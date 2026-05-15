
import { SubscribeMessage, WebSocketGateway, WebSocketServer, OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from '../chat/chat.service';
import { CallHistoryService } from '../chat/call-history.service';

@WebSocketGateway({ cors: true })
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly chatService: ChatService,
    private readonly callHistoryService: CallHistoryService,
  ) {}

  // Map userId to socket.id(s)
  private userSockets: Map<string, Set<string>> = new Map();
  // Map socket.id to userId
  private socketUsers: Map<string, string> = new Map();

  handleConnection(client: Socket) {
    console.log('[Socket] Client connected:', client.id);
  }

  handleDisconnect(client: Socket) {
    console.log('[Socket] Client disconnected:', client.id);
    const userId = this.socketUsers.get(client.id);
    if (userId) {
      this.userSockets.get(userId)?.delete(client.id);
      if (this.userSockets.get(userId)?.size === 0) {
        this.userSockets.delete(userId);
      }
      this.socketUsers.delete(client.id);
      this.broadcastConnectedUsers();
    }
  }

  @SubscribeMessage('registerUser')
  async handleRegisterUser(client: Socket, userId: string) {
    this.socketUsers.set(client.id, userId);
    if (!this.userSockets.has(userId)) {
      this.userSockets.set(userId, new Set());
    }
    this.userSockets.get(userId)!.add(client.id);
    this.broadcastConnectedUsers();

    // Auto-join all persisted rooms for this user
    const rooms = await this.chatService.findRoomsByUserId(userId);
    for (const room of rooms) {
      client.join(room.id);
    }
    console.log('[Socket] Registered user', userId, 'with socket', client.id);
  }

  private broadcastConnectedUsers() {
    const users = Array.from(this.userSockets.keys());
    this.server.emit('connectedUsers', users);
  }

  private formatDuration(seconds: number | null | undefined): string {
    if (!seconds || seconds <= 0) return '0s';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  }

  private async emitSystemMessage(roomId: string, text: string) {
    const saved = await this.chatService.saveMessage(roomId, 'system', text);
    this.server.to(roomId).emit('chatMessage', {
      id: saved.id,
      room: roomId,
      from: 'system',
      text,
      ts: saved.createdAt.getTime(),
      deletedAt: null,
    });
  }

  // ---- Order notifications ----

  notifyAll(payload: any) {
    this.server.emit('orderUpdated', payload);
  }

  notifyUser(userId: string, payload: any) {
    this.server.to(`user:${userId}`).emit('orderPaid', payload);
  }

  @SubscribeMessage('joinUserRoom')
  handleJoinUserRoom(client: Socket, userId: string) {
    client.join(`user:${userId}`);
  }

  // ---- Chat invitations ----

  @SubscribeMessage('inviteToChat')
  handleInviteToChat(client: Socket, targetUserId: string) {
    const fromUserId = this.socketUsers.get(client.id);
    if (!fromUserId) return;
    const sockets = this.userSockets.get(targetUserId);
    if (sockets) {
      for (const sockId of sockets) {
        this.server.to(sockId).emit('chatInvite', { from: fromUserId });
      }
    }
  }

  @SubscribeMessage('chatAccepted')
  handleChatAccepted(client: Socket, payload: { to: string; from: string }) {
    const sockets = this.userSockets.get(payload.to);
    if (sockets) {
      for (const sockId of sockets) {
        this.server.to(sockId).emit('chatAccepted', { from: payload.from });
      }
    }
  }

  @SubscribeMessage('initiateCall')
  async handleInitiateCall(client: Socket, payload: { to: string; roomId: string; callType?: 'audio' | 'video' }) {
    const fromUserId = this.socketUsers.get(client.id);
    if (!fromUserId) return;

    const callType = payload.callType ?? 'video';
    const sockets = this.userSockets.get(payload.to);
    if (sockets) {
      for (const sockId of sockets) {
        this.server.to(sockId).emit('incomingCall', { from: fromUserId, roomId: payload.roomId, callType });
      }
    }
    await this.callHistoryService.createRecord(payload.roomId, fromUserId, payload.to, callType);
  }

  @SubscribeMessage('answerCall')
  async handleAnswerCall(client: Socket, payload: { to: string; roomId: string }) {
    const fromUserId = this.socketUsers.get(client.id);
    if (!fromUserId) return;

    const sockets = this.userSockets.get(payload.to);
    if (sockets) {
      for (const sockId of sockets) {
        this.server.to(sockId).emit('callAnswered', { from: fromUserId, roomId: payload.roomId });
      }
    }
    await this.callHistoryService.markAnswered(payload.roomId);
  }

  @SubscribeMessage('rejectCall')
  async handleRejectCall(client: Socket, payload: { to: string; roomId: string }) {
    const fromUserId = this.socketUsers.get(client.id);
    if (!fromUserId) return;

    const sockets = this.userSockets.get(payload.to);
    if (sockets) {
      for (const sockId of sockets) {
        this.server.to(sockId).emit('callRejected', { from: fromUserId, roomId: payload.roomId });
      }
    }

    const record = await this.callHistoryService.endRecord(payload.roomId, 'rejected');
    const callTypeLabel = record?.callType === 'audio' ? 'voice' : 'video';
    await this.emitSystemMessage(payload.roomId, `Missed ${callTypeLabel} call`);
  }

  @SubscribeMessage('endCall')
  async handleEndCall(client: Socket, payload: { to: string; roomId: string; reason?: string }) {
    const fromUserId = this.socketUsers.get(client.id);
    if (!fromUserId) return;

    const sockets = this.userSockets.get(payload.to);
    if (sockets) {
      for (const sockId of sockets) {
        this.server.to(sockId).emit('callEnded', { from: fromUserId, roomId: payload.roomId });
      }
    }

    if (payload.reason === 'missed') {
      const record = await this.callHistoryService.endRecord(payload.roomId, 'missed');
      const icon = record?.callType === 'audio' ? '🎙' : '📹';
      const label = record?.callType === 'audio' ? 'Voice' : 'Video';
      await this.emitSystemMessage(payload.roomId, `${icon} Missed ${label} call`);
    } else {
      const record = await this.callHistoryService.endRecord(payload.roomId, 'answered');
      const icon = record?.callType === 'audio' ? '🎙' : '📹';
      const label = record?.callType === 'audio' ? 'Voice call' : 'Video call';
      const duration = this.formatDuration(record?.durationSeconds);
      await this.emitSystemMessage(payload.roomId, `${icon} ${label} · ${duration}`);
    }
  }

  @SubscribeMessage('webrtcOffer')
  handleWebrtcOffer(client: Socket, payload: { to: string; roomId: string; sdp: Record<string, any> }) {
    const fromUserId = this.socketUsers.get(client.id);
    if (!fromUserId) return;

    const sockets = this.userSockets.get(payload.to);
    if (sockets) {
      for (const sockId of sockets) {
        this.server.to(sockId).emit('webrtcOffer', { from: fromUserId, roomId: payload.roomId, sdp: payload.sdp });
      }
    }
  }

  @SubscribeMessage('webrtcAnswer')
  handleWebrtcAnswer(client: Socket, payload: { to: string; roomId: string; sdp: Record<string, any> }) {
    const fromUserId = this.socketUsers.get(client.id);
    if (!fromUserId) return;

    const sockets = this.userSockets.get(payload.to);
    if (sockets) {
      for (const sockId of sockets) {
        this.server.to(sockId).emit('webrtcAnswer', { from: fromUserId, roomId: payload.roomId, sdp: payload.sdp });
      }
    }
  }

  @SubscribeMessage('iceCandidate')
  handleIceCandidate(client: Socket, payload: { to: string; roomId: string; candidate: Record<string, any> }) {
    const fromUserId = this.socketUsers.get(client.id);
    if (!fromUserId) return;

    const sockets = this.userSockets.get(payload.to);
    if (sockets) {
      for (const sockId of sockets) {
        this.server.to(sockId).emit('iceCandidate', { from: fromUserId, roomId: payload.roomId, candidate: payload.candidate });
      }
    }
  }

  // ---- DM rooms ----

  @SubscribeMessage('joinChatRoom')
  async handleJoinChatRoom(client: Socket, payload: { roomId: string; otherUserId?: string }) {
    const roomId = typeof payload === 'string' ? payload : payload.roomId;
    const otherUserId = typeof payload === 'string' ? undefined : payload.otherUserId;

    client.join(roomId);

    // Persist DM room if not already stored (roomId = "uid1:uid2" sorted)
    if (otherUserId) {
      const myUserId = this.socketUsers.get(client.id);
      if (myUserId) {
        let room = await this.chatService.findDmRoom(myUserId, otherUserId);
        if (!room) {
          const name = `DM:${[myUserId, otherUserId].sort().join(':')}`;
          room = await this.chatService.createRoom(name, 'dm', [myUserId, otherUserId]);
        }
        // Always join creator's socket to the DB UUID room
        client.join(room.id);
        // Join other user's sockets too
        const otherSockets = this.userSockets.get(otherUserId);
        if (otherSockets) {
          for (const sid of otherSockets) {
            this.server.in(sid).socketsJoin(room.id);
          }
        }
        // Emit dmRoomCreated to both (creator is now in room.id)
        const history = await this.chatService.getMessages(room.id);
        this.server.to(room.id).emit('dmRoomCreated', { roomId: room.id, memberIds: room.memberIds, messages: history });
      }
    }

    console.log(`[Socket] Client ${client.id} joined room: ${roomId}`);
  }

  // ---- Group rooms ----

  @SubscribeMessage('addGroupMembers')
  async handleAddGroupMembers(client: Socket, payload: { roomId: string; newMemberIds: string[] }) {
    const room = await this.chatService.addMembers(payload.roomId, payload.newMemberIds);
    if (!room) return;

    // Join new members' sockets to the room
    for (const memberId of payload.newMemberIds) {
      const sockets = this.userSockets.get(memberId);
      if (sockets) {
        for (const sid of sockets) {
          this.server.in(sid).socketsJoin(room.id);
        }
      }
    }

    // Notify everyone in the room of the updated member list
    this.server.to(room.id).emit('groupMembersAdded', {
      roomId: room.id,
      members: room.memberIds,
    });
  }

  @SubscribeMessage('createGroupRoom')
  async handleCreateGroupRoom(client: Socket, payload: { name: string; members: string[] }) {
    const creatorId = this.socketUsers.get(client.id);
    if (!creatorId) return;

    const allMembers = Array.from(new Set([creatorId, ...payload.members]));
    const room = await this.chatService.createRoom(payload.name, 'group', allMembers);

    // Join all online members' sockets to the new room
    for (const memberId of allMembers) {
      const sockets = this.userSockets.get(memberId);
      if (sockets) {
        for (const sid of sockets) {
          this.server.in(sid).socketsJoin(room.id);
        }
      }
    }

    // Notify all members
    this.server.to(room.id).emit('groupRoomCreated', {
      roomId: room.id,
      name: room.name,
      members: allMembers,
    });

    console.log(`[Socket] Group room created: ${room.id} (${room.name})`);
  }

  @SubscribeMessage('getConnectedUsers')
  handleGetConnectedUsers(client: Socket) {
    const users = Array.from(this.userSockets.keys());
    client.emit('connectedUsers', users);
  }

  @SubscribeMessage('getMyRooms')
  async handleGetMyRooms(client: Socket, userId: string) {
    const rooms = await this.chatService.findRoomsByUserId(userId);
    // Re-join all rooms and fetch last 50 messages per room
    const roomsWithHistory = await Promise.all(
      rooms.map(async (room) => {
        client.join(room.id);
        const messages = await this.chatService.getMessages(room.id);
        return { ...room, messages };
      })
    );
    client.emit('myRooms', roomsWithHistory);
  }

  // ---- Messages ----

  @SubscribeMessage('chatMessage')
  async handleChatMessage(client: Socket, payload: { room: string; text: string; from: string }) {
    const { room, text, from } = payload;
    // Persist to DB
    const saved = await this.chatService.saveMessage(room, from, text);
    this.server.to(room).emit('chatMessage', {
      id: saved.id,
      room,
      from,
      text,
      ts: saved.createdAt.getTime(),
      deletedAt: null,
      readBy: saved.readBy ?? [from],
    });
    console.log(`[Socket] Message in room ${room} from ${from}: ${text}`);
  }

  @SubscribeMessage('deleteMessage')
  async handleDeleteMessage(client: Socket, payload: { roomId: string; messageId: string }) {
    const actorUserId = this.socketUsers.get(client.id);
    if (!actorUserId) return;

    const deleted = await this.chatService.deleteMessage(payload.messageId, actorUserId);
    if (!deleted) return;

    this.server.to(payload.roomId).emit('messageDeleted', {
      roomId: payload.roomId,
      messageId: deleted.id,
      deletedAt: deleted.deletedAt?.getTime() ?? Date.now(),
      deletedBy: actorUserId,
    });
  }

  @SubscribeMessage('deleteAllMessagesInRoom')
  async handleDeleteAllMessagesInRoom(client: Socket, payload: { roomId: string }) {
    const actorUserId = this.socketUsers.get(client.id);
    if (!actorUserId) return;

    const deleted = await this.chatService.deleteAllMessagesInRoom(payload.roomId, actorUserId);
    if (!deleted) return;

    this.server.to(payload.roomId).emit('allMessagesDeletedInRoom', {
      roomId: payload.roomId,
      deletedBy: actorUserId,
    });
  }

  @SubscribeMessage('markRead')
  async handleMarkRead(client: Socket, payload: { roomId: string }) {
    const userId = this.socketUsers.get(client.id);
    if (!userId) return;
    const readMessageIds = await this.chatService.markMessagesRead(payload.roomId, userId);
    if (readMessageIds.length === 0) return;
    this.server.to(payload.roomId).emit('messagesRead', {
      roomId: payload.roomId,
      userId,
      messageIds: readMessageIds,
    });
  }
}
