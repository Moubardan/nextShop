"use client";
import React, { useEffect, useRef, useState, Suspense } from "react";
import { getUserNameById } from "../../lib/userApi";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { socket, registerUser } from "../../lib/socket";

// ---- Types ----
type Message = { id: string; from: string; text: string; ts: number; deletedAt?: number | null; readBy?: string[] };
type Room = { roomId: string; name: string; type: "dm" | "group"; members: string[] };
type CallInvitation = { from: string; roomId: string; callType?: 'audio' | 'video' };
type CallStatus = "idle" | "calling" | "ringing" | "connecting" | "active";

// ---- Helpers ----
function roomInitials(name: string) {
    return name.replace("DM:", "").split(":")[0].slice(0, 2).toUpperCase();
}

// ---- Main component wrapped in Suspense ----
export default function ChatPageWrapper() {
    return (
        <Suspense>
            <ChatPage />
        </Suspense>
    );
}

function ChatPage() {
    const { data: session } = useSession();
    const router = useRouter();
    const searchParams = useSearchParams();
    const myId = session?.user?.id ?? "";
    const activeRoomIdRef = useRef<string | null>(null);
    const seenMessageKeysRef = useRef<Set<string>>(new Set());

    // Rooms
    const [rooms, setRooms] = useState<Room[]>([]);
    const [activeRoomId, setActiveRoomId] = useState<string | null>(null);

    // Messages keyed by roomId
    const [messages, setMessages] = useState<Record<string, Message[]>>({});
    const [unread, setUnread] = useState<Record<string, number>>({});
    const [lastReadByRoom, setLastReadByRoom] = useState<Record<string, number>>({});
    const [hasLoadedLastRead, setHasLoadedLastRead] = useState(false);

    // Input
    const [input, setInput] = useState("");

    // User name cache
    const [userNames, setUserNames] = useState<Record<string, string>>({});

    // Connected users (for group creation)
    const [connectedUsers, setConnectedUsers] = useState<string[]>([]);
    const [showGroupCreate, setShowGroupCreate] = useState(false);
    const [groupName, setGroupName] = useState("");
    const [groupMembers, setGroupMembers] = useState<string[]>([]);
    const [pendingDmUserId, setPendingDmUserId] = useState<string | null>(null);
    const [showAddMembers, setShowAddMembers] = useState(false);
    const [addMemberIds, setAddMemberIds] = useState<string[]>([]);
    const [incomingCall, setIncomingCall] = useState<CallInvitation | null>(null);
    const [callStatus, setCallStatus] = useState<CallStatus>("idle");
    const [callPeerUserId, setCallPeerUserId] = useState<string | null>(null);
    const [callRoomId, setCallRoomId] = useState<string | null>(null);
    const [callNotice, setCallNotice] = useState<string | null>(null);
    const [isMuted, setIsMuted] = useState(false);
    const [isCameraOff, setIsCameraOff] = useState(false);
    const [callType, setCallType] = useState<'audio' | 'video'>('video');

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
    const localStreamRef = useRef<MediaStream | null>(null);
    const remoteStreamRef = useRef<MediaStream | null>(null);
    const remoteVideoRef = useRef<HTMLVideoElement>(null);
    const localVideoRef = useRef<HTMLVideoElement>(null);
    const callStatusRef = useRef<CallStatus>("idle");
    const callPeerUserIdRef = useRef<string | null>(null);
    const callRoomIdRef = useRef<string | null>(null);
    const callTimeoutRef = useRef<number | null>(null);
    const messageSoundContextRef = useRef<AudioContext | null>(null);
    const isMessageSoundEnabledRef = useRef(false);
    const callTypeRef = useRef<'audio' | 'video'>('video');
    const callRingtoneIntervalRef = useRef<number | null>(null);
    const ringbackIntervalRef = useRef<number | null>(null);

    // Resolve a user name, caching results
    const resolveName = (userId: string) => {
        if (userId === myId) return "You";
        if (userId === "system") return "System";
        if (userNames[userId]) return userNames[userId];
        getUserNameById(userId).then((name) => {
            if (name) setUserNames((p) => ({ ...p, [userId]: name }));
        });
        return userId;
    };

    // Resolve room display name
    const roomDisplayName = (room: Room) => {
        if (room.type === "group") return room.name;
        // DM: show other user's name
        const otherId = room.members.find((m) => m !== myId) ?? "";
        return userNames[otherId] || otherId;
    };

    const userLabel = (userId: string) => {
        if (userId === myId) return "You";
        if (userId === "system") return "System";
        return userNames[userId] || userId;
    };

    const isSystemMessage = (msg: Message) => msg.from === "system";

    const currentCallPeerName = callPeerUserId ? userLabel(callPeerUserId) : "";

    const getDmOtherUserId = (room: Room | undefined) => {
        if (!room || room.type !== "dm") return null;
        return room.members.find((memberId) => memberId !== myId) ?? null;
    };

    const stopCallRingtone = () => {
        if (callRingtoneIntervalRef.current) {
            window.clearInterval(callRingtoneIntervalRef.current);
            callRingtoneIntervalRef.current = null;
        }
    };

    const stopRingbackTone = () => {
        if (ringbackIntervalRef.current) {
            window.clearInterval(ringbackIntervalRef.current);
            ringbackIntervalRef.current = null;
        }
    };

    const cleanupCall = (notice?: string) => {
        if (callTimeoutRef.current) {
            window.clearTimeout(callTimeoutRef.current);
            callTimeoutRef.current = null;
        }

        peerConnectionRef.current?.close();
        peerConnectionRef.current = null;

        localStreamRef.current?.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
        remoteStreamRef.current = null;

        if (localVideoRef.current) {
            localVideoRef.current.srcObject = null;
        }
        if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = null;
        }

        setIncomingCall(null);
        setCallStatus("idle");
        setCallPeerUserId(null);
        setCallRoomId(null);
        setIsMuted(false);
        setIsCameraOff(false);
        setCallType('video');
        callTypeRef.current = 'video';
        stopCallRingtone();
        stopRingbackTone();
        if (notice) {
            setCallNotice(notice);
        }
    };

    const playCallRingtone = () => {
        const audioContext = messageSoundContextRef.current;
        if (!audioContext) return;
        stopCallRingtone();

        const ring = () => {
            const ctx = messageSoundContextRef.current;
            if (!ctx) return;
            const playBeep = (startOffset: number) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                const t = ctx.currentTime + startOffset;
                osc.type = "sine";
                osc.frequency.setValueAtTime(880, t);
                gain.gain.setValueAtTime(0.0001, t);
                gain.gain.exponentialRampToValueAtTime(0.08, t + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(t);
                osc.stop(t + 0.17);
            };
            playBeep(0);
            playBeep(0.22);
        };

        const startRinging = () => {
            ring();
            callRingtoneIntervalRef.current = window.setInterval(ring, 2000);
        };

        if (audioContext.state === "suspended") {
            void audioContext.resume().then(startRinging).catch(() => undefined);
        } else {
            startRinging();
        }
    };

    const playRingbackTone = () => {
        const audioContext = messageSoundContextRef.current;
        if (!audioContext) return;
        stopRingbackTone();

        const beep = () => {
            const ctx = messageSoundContextRef.current;
            if (!ctx) return;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const t = ctx.currentTime;
            osc.type = "sine";
            osc.frequency.setValueAtTime(440, t);
            gain.gain.setValueAtTime(0.0001, t);
            gain.gain.exponentialRampToValueAtTime(0.04, t + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.45);
        };

        const startRingback = () => {
            beep();
            ringbackIntervalRef.current = window.setInterval(beep, 1500);
        };

        if (audioContext.state === "suspended") {
            void audioContext.resume().then(startRingback).catch(() => undefined);
        } else {
            startRingback();
        }
    };

    const playIncomingMessageSound = () => {
        const audioContext = messageSoundContextRef.current;
        if (!audioContext || !isMessageSoundEnabledRef.current) {
            return;
        }

        const startTone = () => {
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            const startAt = audioContext.currentTime;

            oscillator.type = "triangle";
            oscillator.frequency.setValueAtTime(880, startAt);
            oscillator.frequency.exponentialRampToValueAtTime(660, startAt + 0.12);

            gainNode.gain.setValueAtTime(0.0001, startAt);
            gainNode.gain.exponentialRampToValueAtTime(0.035, startAt + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.14);

            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            oscillator.start(startAt);
            oscillator.stop(startAt + 0.15);
        };

        if (audioContext.state === "suspended") {
            void audioContext.resume().then(startTone).catch(() => undefined);
            return;
        }

        startTone();
    };

    useEffect(() => {
        const AudioContextClass = window.AudioContext;
        if (!AudioContextClass) {
            return;
        }

        const audioContext = new AudioContextClass();
        messageSoundContextRef.current = audioContext;

        const enableMessageSound = () => {
            isMessageSoundEnabledRef.current = true;
            if (audioContext.state === "suspended") {
                void audioContext.resume().catch(() => undefined);
            }
        };

        window.addEventListener("pointerdown", enableMessageSound, { passive: true });
        window.addEventListener("keydown", enableMessageSound);

        return () => {
            window.removeEventListener("pointerdown", enableMessageSound);
            window.removeEventListener("keydown", enableMessageSound);
            messageSoundContextRef.current = null;
            void audioContext.close().catch(() => undefined);
        };
    }, []);

    const describeCallStartError = (error: unknown) => {
        if (error instanceof DOMException) {
            if (error.name === "NotAllowedError") return "Camera or microphone access was blocked in this browser.";
            if (error.name === "NotFoundError") return "No camera or microphone was found.";
            if (error.name === "NotReadableError") return "Camera or microphone is already in use by another app.";
            if (error.name === "OverconstrainedError") return "This browser could not satisfy the requested camera settings.";
            if (error.name === "SecurityError") return "Video calling requires a secure browser context.";
            if (error.message) return error.message;
        }

        if (error instanceof Error && error.message) {
            return error.message;
        }

        return "Unable to access camera or microphone.";
    };

    const attachStreamToVideo = async (videoEl: HTMLVideoElement | null, stream: MediaStream) => {
        if (!videoEl) return;
        videoEl.srcObject = stream;

        try {
            await videoEl.play();
        } catch (error) {
            console.warn("Unable to autoplay call video stream.", error);
        }
    };

    const waitForCallOverlay = () => new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
    });

    const ensureLocalStream = async (type: 'audio' | 'video' = 'video') => {
        if (localStreamRef.current) return localStreamRef.current;

        if (type === 'audio') {
            const stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
            localStreamRef.current = stream;
            setIsCameraOff(true);
            return stream;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            localStreamRef.current = stream;
            setIsCameraOff(false);
            await attachStreamToVideo(localVideoRef.current, stream);
            return stream;
        } catch (error) {
            const shouldRetryAudioOnly = error instanceof DOMException
                && ["NotReadableError", "NotFoundError", "OverconstrainedError"].includes(error.name);

            if (!shouldRetryAudioOnly) {
                throw error;
            }

            const stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
            localStreamRef.current = stream;
            setIsCameraOff(true);
            setCallNotice("Camera unavailable in this browser. Joined with microphone only.");

            if (localVideoRef.current) {
                localVideoRef.current.srcObject = null;
            }

            return stream;
        }
    };

    const createPeerConnection = async (targetUserId: string, roomId: string) => {
        if (peerConnectionRef.current) return peerConnectionRef.current;

        const connection = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
        const stream = await ensureLocalStream(callTypeRef.current);
        stream.getTracks().forEach((track) => connection.addTrack(track, stream));

        connection.onicecandidate = (event) => {
            if (event.candidate) {
                socket.emit("iceCandidate", {
                    to: targetUserId,
                    roomId,
                    candidate: event.candidate.toJSON(),
                });
            }
        };

        connection.ontrack = (event) => {
            const [remoteStream] = event.streams;
            remoteStreamRef.current = remoteStream;
            void attachStreamToVideo(remoteVideoRef.current, remoteStream);
        };

        connection.onconnectionstatechange = () => {
            if (connection.connectionState === "connected") {
                setCallStatus("active");
            }
            if (["failed", "closed", "disconnected"].includes(connection.connectionState)) {
                cleanupCall("Call disconnected.");
            }
        };

        peerConnectionRef.current = connection;
        return connection;
    };

    const toggleMute = () => {
        const stream = localStreamRef.current;
        if (!stream) return;
        const nextMuted = !isMuted;
        stream.getAudioTracks().forEach((track) => {
            track.enabled = !nextMuted;
        });
        setIsMuted(nextMuted);
    };

    const toggleCamera = () => {
        const stream = localStreamRef.current;
        if (!stream) return;
        const nextCameraOff = !isCameraOff;
        stream.getVideoTracks().forEach((track) => {
            track.enabled = !nextCameraOff;
        });
        setIsCameraOff(nextCameraOff);
    };

    const persistLastRead = (roomId: string, readTs: number) => {
        if (!myId || !readTs) return;
        try {
            const storageKey = `chat:lastRead:${myId}`;
            const stored = window.localStorage.getItem(storageKey);
            const current = stored ? (JSON.parse(stored) as Record<string, number>) : {};
            current[roomId] = Math.max(current[roomId] ?? 0, readTs);
            window.localStorage.setItem(storageKey, JSON.stringify(current));
        } catch {
            // Ignore storage errors.
        }
    };

    const getLatestRoomTimestamp = (roomId: string) => {
        const roomMessages = messages[roomId] ?? [];
        return roomMessages.length > 0 ? roomMessages[roomMessages.length - 1].ts : 0;
    };

    const markRoomAsRead = (roomId: string, readTs?: number) => {
        const latestTs = readTs ?? getLatestRoomTimestamp(roomId);
        setLastReadByRoom((prev) => ({
            ...prev,
            [roomId]: Math.max(prev[roomId] ?? 0, latestTs),
        }));
        persistLastRead(roomId, latestTs);
    };

    const addMessage = (roomId: string, msg: Message) => {
        setMessages((prev) => ({
            ...prev,
            [roomId]: [...(prev[roomId] ?? []), msg],
        }));
    };

    const markMessageDeleted = (roomId: string, messageId: string, deletedAt: number) => {
        setMessages((prev) => ({
            ...prev,
            [roomId]: (prev[roomId] ?? []).map((msg) =>
                msg.id === messageId ? { ...msg, text: "", deletedAt } : msg,
            ),
        }));
    };

    const addRoom = (room: Room, autoOpen = false) => {
        setRooms((prev) => {
            if (prev.find((r) => r.roomId === room.roomId)) return prev;
            // For DM rooms, also deduplicate by member set (prevents showing duplicate DMs)
            if (room.type === "dm") {
                const key = room.members.slice().sort().join(":");
                if (prev.find((r) => r.type === "dm" && r.members.slice().sort().join(":") === key)) return prev;
            }
            return [...prev, room];
        });
        if (autoOpen) setActiveRoomId(room.roomId);
        // Pre-resolve names
        room.members.forEach((m) => {
            if (m !== myId && !userNames[m]) resolveName(m);
        });
    };

    // ---- Socket setup ----
    useEffect(() => {
        if (!myId) return;
        registerUser(myId);

        // Load persisted rooms from DB
        socket.emit("getMyRooms", myId);
        // Request current connected users (in case we missed the broadcast)
        socket.emit("getConnectedUsers");

        // Connected users list (for group creation)
        const handleConnectedUsers = (list: string[]) => {
            const others = list.filter((u) => u !== myId);
            setConnectedUsers(others);
            // Resolve names for all online users
            others.forEach((uid) => {
                if (!userNames[uid]) {
                    getUserNameById(uid).then((name) => {
                        if (name) setUserNames((p) => ({ ...p, [uid]: name }));
                    });
                }
            });
        };

        // Receive persisted rooms on connect/reconnect
        const handleMyRooms = (dbRooms: { id: string; name: string; type: "dm" | "group"; memberIds: string[]; messages?: { id: string; fromUserId: string; text: string; createdAt: string; deletedAt?: string | null; readBy?: string[] }[] }[]) => {
            for (const r of dbRooms) {
                addRoom({ roomId: r.id, name: r.name, type: r.type, members: r.memberIds });
                if (r.messages && r.messages.length > 0) {
                    setMessages((prev) => ({
                        ...prev,
                        [r.id]: r.messages!.map((m) => ({ id: m.id, from: m.fromUserId, text: m.text, ts: new Date(m.createdAt).getTime(), deletedAt: m.deletedAt ? new Date(m.deletedAt).getTime() : null, readBy: m.readBy ?? [] })),
                    }));
                }
            }
            // Auto-open if we're waiting for a specific DM room
            setPendingDmUserId((pending) => {
                if (!pending) return null;
                const found = dbRooms.find(
                    (r) => r.type === "dm" && r.memberIds.includes(pending)
                );
                if (found) {
                    setActiveRoomId(found.id);
                    return null;
                }
                return pending;
            });
        };

        // New DM room created (persisted)
        const handleDmRoomCreated = (payload: { roomId: string; memberIds: string[]; messages?: { id: string; fromUserId: string; text: string; createdAt: string; deletedAt?: string | null }[] }) => {
            const otherId = payload.memberIds.find((m) => m !== myId) ?? "";
            if (payload.messages && payload.messages.length > 0) {
                setMessages((prev) => ({
                    ...prev,
                    [payload.roomId]: payload.messages!.map((m) => ({ id: m.id, from: m.fromUserId, text: m.text, ts: new Date(m.createdAt).getTime(), deletedAt: m.deletedAt ? new Date(m.deletedAt).getTime() : null, readBy: (m as any).readBy ?? [] })),
                }));
            }
            // Auto-open if this is the DM we were waiting for (from ?dm= param)
            setPendingDmUserId((pending) => {
                const shouldOpen = pending !== null && (pending === otherId || payload.memberIds.includes(pending));
                addRoom({ roomId: payload.roomId, name: `DM:${otherId}`, type: "dm", members: payload.memberIds }, shouldOpen);
                return shouldOpen ? null : pending;
            });
        };

        // New group room
        const handleGroupRoomCreated = (payload: { roomId: string; name: string; members: string[] }) => {
            addRoom({ roomId: payload.roomId, name: payload.name, type: "group", members: payload.members });
            setShowGroupCreate(false);
            setActiveRoomId(payload.roomId);
        };

        // Incoming message
        const handleChatMessage = (msg: { id: string; room: string; from: string; text: string; ts?: number; deletedAt?: number | null; readBy?: string[] }) => {
            const incoming: Message = { id: msg.id, from: msg.from, text: msg.text, ts: msg.ts ?? Date.now(), deletedAt: msg.deletedAt ?? null, readBy: msg.readBy ?? [msg.from] };
            const messageKey = `${msg.room}|${incoming.from}|${incoming.ts}|${incoming.text}`;
            if (seenMessageKeysRef.current.has(messageKey)) {
                return;
            }
            seenMessageKeysRef.current.add(messageKey);
            addMessage(msg.room, incoming);
            if (activeRoomIdRef.current === msg.room) {
                markRoomAsRead(msg.room, incoming.ts);
                socket.emit("markRead", { roomId: msg.room });
            } else if (msg.from !== myId) {
                setUnread((prev) => ({ ...prev, [msg.room]: (prev[msg.room] ?? 0) + 1 }));
            }
            if (msg.from !== myId && msg.from !== "system") {
                playIncomingMessageSound();
            }
            // Resolve sender name
            if (msg.from !== myId) resolveName(msg.from);
        };

        // Someone read messages in this room
        const handleMessagesRead = (payload: { roomId: string; userId: string; messageIds: string[] }) => {
            const ids = new Set(payload.messageIds);
            setMessages((prev) => ({
                ...prev,
                [payload.roomId]: (prev[payload.roomId] ?? []).map((m) =>
                    ids.has(m.id) && !(m.readBy ?? []).includes(payload.userId)
                        ? { ...m, readBy: [...(m.readBy ?? []), payload.userId] }
                        : m
                ),
            }));
        };

        // Group members updated
        const handleGroupMembersAdded = (payload: { roomId: string; members: string[] }) => {
            setRooms((prev) => prev.map((r) =>
                r.roomId === payload.roomId ? { ...r, members: payload.members } : r
            ));
            // Resolve any new member names
            payload.members.forEach((m) => { if (m !== myId) resolveName(m); });
            setShowAddMembers(false);
            setAddMemberIds([]);
        };

        const handleIncomingCall = (payload: CallInvitation) => {
            if (callStatusRef.current !== "idle") {
                socket.emit("rejectCall", { to: payload.from, roomId: payload.roomId });
                return;
            }
            const incomingCallType = payload.callType ?? 'video';
            setCallType(incomingCallType);
            callTypeRef.current = incomingCallType;
            setIncomingCall(payload);
            setCallPeerUserId(payload.from);
            setCallRoomId(payload.roomId);
            setCallStatus("ringing");
            setCallNotice(null);
            resolveName(payload.from);
            playCallRingtone();
        };

        const handleCallAnswered = async (payload: { from: string; roomId: string }) => {
            if (callPeerUserIdRef.current !== payload.from || callRoomIdRef.current !== payload.roomId) return;
            stopRingbackTone();
            const connection = await createPeerConnection(payload.from, payload.roomId);
            const offer = await connection.createOffer();
            await connection.setLocalDescription(offer);
            socket.emit("webrtcOffer", { to: payload.from, roomId: payload.roomId, sdp: offer });
            setCallStatus("connecting");
        };

        const handleCallRejected = () => {
            stopRingbackTone();
            cleanupCall("Call rejected.");
        };

        const handleCallEnded = () => {
            stopRingbackTone();
            cleanupCall("Call ended.");
        };

        const handleWebrtcOffer = async (payload: { from: string; roomId: string; sdp: RTCSessionDescriptionInit }) => {
            const connection = await createPeerConnection(payload.from, payload.roomId);
            await connection.setRemoteDescription(new RTCSessionDescription(payload.sdp));
            const answer = await connection.createAnswer();
            await connection.setLocalDescription(answer);
            socket.emit("webrtcAnswer", { to: payload.from, roomId: payload.roomId, sdp: answer });
            setCallStatus("connecting");
        };

        const handleWebrtcAnswer = async (payload: { sdp: RTCSessionDescriptionInit }) => {
            if (!peerConnectionRef.current) return;
            await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        };

        const handleIceCandidate = async (payload: { candidate: RTCIceCandidateInit }) => {
            if (!peerConnectionRef.current) return;
            await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
        };

        const handleMessageDeleted = (payload: { roomId: string; messageId: string; deletedAt: number }) => {
            markMessageDeleted(payload.roomId, payload.messageId, payload.deletedAt);
        };

        const handleAllMessagesDeleted = (payload: { roomId: string }) => {
            setMessages((prev) => ({
                ...prev,
                [payload.roomId]: (prev[payload.roomId] ?? []).map((msg) => ({ ...msg, text: "", deletedAt: Date.now() })),
            }));
            markRoomAsRead(payload.roomId);
        };

        socket.on("connectedUsers", handleConnectedUsers);
        socket.on("myRooms", handleMyRooms);
        socket.on("dmRoomCreated", handleDmRoomCreated);
        socket.on("groupRoomCreated", handleGroupRoomCreated);
        socket.on("groupMembersAdded", handleGroupMembersAdded);
        socket.on("incomingCall", handleIncomingCall);
        socket.on("callAnswered", handleCallAnswered);
        socket.on("callRejected", handleCallRejected);
        socket.on("callEnded", handleCallEnded);
        socket.on("webrtcOffer", handleWebrtcOffer);
        socket.on("webrtcAnswer", handleWebrtcAnswer);
        socket.on("iceCandidate", handleIceCandidate);
        socket.on("messageDeleted", handleMessageDeleted);
        socket.on("allMessagesDeletedInRoom", handleAllMessagesDeleted);
        socket.on("chatMessage", handleChatMessage);
        socket.on("messagesRead", handleMessagesRead);

        return () => {
            socket.off("connectedUsers", handleConnectedUsers);
            socket.off("myRooms", handleMyRooms);
            socket.off("dmRoomCreated", handleDmRoomCreated);
            socket.off("groupRoomCreated", handleGroupRoomCreated);
            socket.off("groupMembersAdded", handleGroupMembersAdded);
            socket.off("incomingCall", handleIncomingCall);
            socket.off("callAnswered", handleCallAnswered);
            socket.off("callRejected", handleCallRejected);
            socket.off("callEnded", handleCallEnded);
            socket.off("webrtcOffer", handleWebrtcOffer);
            socket.off("webrtcAnswer", handleWebrtcAnswer);
            socket.off("iceCandidate", handleIceCandidate);
            socket.off("messageDeleted", handleMessageDeleted);
            socket.off("allMessagesDeletedInRoom", handleAllMessagesDeleted);
            socket.off("chatMessage", handleChatMessage);
            socket.off("messagesRead", handleMessagesRead);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [myId]);

    useEffect(() => {
        callStatusRef.current = callStatus;
    }, [callStatus]);

    useEffect(() => {
        callPeerUserIdRef.current = callPeerUserId;
    }, [callPeerUserId]);

    useEffect(() => {
        callRoomIdRef.current = callRoomId;
    }, [callRoomId]);

    useEffect(() => {
        callTypeRef.current = callType;
    }, [callType]);

    useEffect(() => {
        if (!callNotice) return;
        const timeoutId = window.setTimeout(() => setCallNotice(null), 4000);
        return () => window.clearTimeout(timeoutId);
    }, [callNotice]);

    useEffect(() => {
        if (!incomingCall && callStatus === "idle") return;

        if (localStreamRef.current) {
            void attachStreamToVideo(localVideoRef.current, localStreamRef.current);
        }

        if (remoteStreamRef.current) {
            void attachStreamToVideo(remoteVideoRef.current, remoteStreamRef.current);
        }
    }, [incomingCall, callStatus]);

    useEffect(() => {
        if (!myId) return;
        setHasLoadedLastRead(false);
        try {
            const stored = window.localStorage.getItem(`chat:lastRead:${myId}`);
            if (stored) {
                setLastReadByRoom(JSON.parse(stored) as Record<string, number>);
            } else {
                setLastReadByRoom({});
            }
        } catch {
            setLastReadByRoom({});
        } finally {
            setHasLoadedLastRead(true);
        }
    }, [myId]);

    useEffect(() => {
        if (!myId || !hasLoadedLastRead) return;
        window.localStorage.setItem(`chat:lastRead:${myId}`, JSON.stringify(lastReadByRoom));
    }, [myId, lastReadByRoom, hasLoadedLastRead]);

    useEffect(() => {
        if (!hasLoadedLastRead) return;
        const nextUnread: Record<string, number> = {};
        for (const room of rooms) {
            const lastReadTs = lastReadByRoom[room.roomId] ?? 0;
            nextUnread[room.roomId] = (messages[room.roomId] ?? []).filter(
                (msg) => msg.from !== myId && !msg.deletedAt && msg.ts > lastReadTs,
            ).length;
        }
        setUnread(nextUnread);
    }, [rooms, messages, lastReadByRoom, myId, hasLoadedLastRead]);

    useEffect(() => {
        if (!myId || !hasLoadedLastRead) return;
        const totalUnread = Object.values(unread).reduce((sum, count) => sum + count, 0);
        window.localStorage.setItem(`chat:unreadTotal:${myId}`, String(totalUnread));
        window.dispatchEvent(new CustomEvent("chat-unread-updated", { detail: { userId: myId, totalUnread } }));
    }, [myId, unread, hasLoadedLastRead]);

    // ---- Handle ?dm= URL param (from invite accept) ----
    useEffect(() => {
        if (!myId) return;
        const dmUserId = searchParams.get("dm");
        if (!dmUserId) return;
        // Check if we already have this DM room loaded
        setRooms((prev) => {
            const key = [myId, dmUserId].sort().join(":");
            const existing = prev.find((r) => r.type === "dm" && r.members.slice().sort().join(":") === key);
            if (existing) {
                setActiveRoomId(existing.roomId);
            } else {
                // Room not loaded yet — emit joinChatRoom once so backend creates/finds it
                setPendingDmUserId(dmUserId);
                socket.emit("joinChatRoom", { roomId: key, otherUserId: dmUserId });
            }
            return prev;
        });
        resolveName(dmUserId);
        router.replace("/chat");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [myId, searchParams]);

    // ---- Auto-scroll ----
    useEffect(() => {
        activeRoomIdRef.current = activeRoomId;
    }, [activeRoomId]);

    useEffect(() => {
        if (!myId) return;
        const persistActiveRoomRead = () => {
            const roomId = activeRoomIdRef.current;
            if (!roomId) return;
            markRoomAsRead(roomId);
        };

        window.addEventListener("beforeunload", persistActiveRoomRead);
        return () => {
            persistActiveRoomRead();
            window.removeEventListener("beforeunload", persistActiveRoomRead);
        };
    }, [myId, messages]);

    useEffect(() => {
        if (!activeRoomId) return;
        markRoomAsRead(activeRoomId);
    }, [activeRoomId, messages]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, activeRoomId]);

    // ---- Clear unread on room switch ----
    const openRoom = (roomId: string) => {
        setActiveRoomId(roomId);
        markRoomAsRead(roomId);
        setShowGroupCreate(false);
        socket.emit("markRead", { roomId });
    };

    // ---- Send message ----
    const sendMessage = () => {
        if (!input.trim() || !activeRoomId || !myId) return;
        socket.emit("chatMessage", { room: activeRoomId, text: input, from: myId });
        setInput("");
    };

    const deleteMessage = (messageId: string) => {
        if (!activeRoomId) return;
        socket.emit("deleteMessage", { roomId: activeRoomId, messageId });
    };

    const clearRoomMessages = () => {
        if (!activeRoomId) return;
        if (!window.confirm("Delete all messages in this chat?")) return;
        socket.emit("deleteAllMessagesInRoom", { roomId: activeRoomId });
    };

    const startVideoCall = async (type: 'audio' | 'video' = 'video') => {
        if (!activeRoom || activeRoom.type !== "dm" || callStatusRef.current !== "idle") return;
        const otherUserId = getDmOtherUserId(activeRoom);
        if (!otherUserId) return;

        try {
            setCallType(type);
            callTypeRef.current = type;
            setCallPeerUserId(otherUserId);
            setCallRoomId(activeRoom.roomId);
            setCallStatus("calling");
            setCallNotice(null);
            await waitForCallOverlay();
            await ensureLocalStream(type);
            socket.emit("initiateCall", { to: otherUserId, roomId: activeRoom.roomId, callType: type });
            playRingbackTone();
            callTimeoutRef.current = window.setTimeout(() => {
                if (callStatusRef.current === "calling") {
                    stopRingbackTone();
                    socket.emit("endCall", { to: otherUserId, roomId: activeRoom.roomId, reason: "missed" });
                    cleanupCall("No answer.");
                }
            }, 30000);
        } catch (error) {
            console.error("Unable to start outgoing video call.", error);
            cleanupCall(describeCallStartError(error));
        }
    };

    const acceptIncomingCall = async () => {
        if (!incomingCall || callStatusRef.current !== "ringing") return;

        try {
            stopCallRingtone();
            setCallPeerUserId(incomingCall.from);
            setCallRoomId(incomingCall.roomId);
            setIncomingCall(null);
            setCallStatus("connecting");
            setCallNotice(null);
            await waitForCallOverlay();
            await createPeerConnection(incomingCall.from, incomingCall.roomId);
            socket.emit("answerCall", { to: incomingCall.from, roomId: incomingCall.roomId });
        } catch (error) {
            console.error("Unable to accept incoming video call.", error);
            cleanupCall(describeCallStartError(error));
        }
    };

    const rejectIncomingCall = () => {
        if (!incomingCall) return;
        stopCallRingtone();
        socket.emit("rejectCall", { to: incomingCall.from, roomId: incomingCall.roomId });
        cleanupCall();
    };

    const endCurrentCall = () => {
        if (callPeerUserId && callRoomId) {
            socket.emit("endCall", { to: callPeerUserId, roomId: callRoomId });
        }
        cleanupCall("Call ended.");
    };

    // ---- Create group ----
    const createGroup = () => {
        if (!groupName.trim() || groupMembers.length === 0) return;
        socket.emit("createGroupRoom", { name: groupName, members: groupMembers });
        setGroupName("");
        setGroupMembers([]);
    };

    // ---- Add members to group ----
    const submitAddMembers = () => {
        if (!activeRoomId || addMemberIds.length === 0) return;
        socket.emit("addGroupMembers", { roomId: activeRoomId, newMemberIds: addMemberIds });
    };

    const activeRoom = rooms.find((r) => r.roomId === activeRoomId);
    const activeMessages = activeRoomId ? (messages[activeRoomId] ?? []) : [];

    return (
        <div className="chat-layout">
            {/* ---- Sidebar ---- */}
            <aside className="chat-sidebar">
                <div className="chat-sidebar-header">
                    <h2>💬 Chats</h2>
                    <button
                        className="btn btn-sm"
                        style={{ fontSize: "0.75rem" }}
                        onClick={() => { setShowGroupCreate(true); setActiveRoomId(null); }}
                    >
                        + Group
                    </button>
                </div>
                <div className="chat-sidebar-list">
                    {rooms.length === 0 && (
                        <div style={{ padding: "1rem", color: "var(--text-muted)", fontSize: "0.8rem" }}>
                            No conversations yet.
                        </div>
                    )}
                    {rooms.map((room) => {
                        const displayName = roomDisplayName(room);
                        const lastMsg = [...(messages[room.roomId] ?? [])].reverse().find((msg) => true);
                        const badge = unread[room.roomId];
                        return (
                            <div
                                key={room.roomId}
                                className={`chat-room-item${activeRoomId === room.roomId ? " active" : ""}`}
                                onClick={() => openRoom(room.roomId)}
                            >
                                <div className={`chat-room-avatar ${room.type}`}>
                                    {room.type === "group" ? room.name.slice(0, 2).toUpperCase() : displayName.slice(0, 1).toUpperCase()}
                                </div>
                                <div className="chat-room-info">
                                    <div className="chat-room-name">{displayName}</div>
                                    <div className="chat-room-last">
                                        {lastMsg ? (lastMsg.deletedAt ? "Message deleted" : (lastMsg.from === myId ? "You: " : "") + lastMsg.text) : room.type === "group" ? "Group chat" : "Direct message"}
                                    </div>
                                </div>
                                {badge ? <div className="chat-room-badge">{badge}</div> : null}
                            </div>
                        );
                    })}
                </div>
            </aside>

            {/* ---- Main panel ---- */}
            {showGroupCreate ? (
                <div className="chat-panel">
                    <div className="chat-header">
                        <button className="btn btn-ghost btn-sm" onClick={() => setShowGroupCreate(false)}>←</button>
                        <span style={{ fontWeight: 700 }}>New Group Chat</span>
                    </div>
                    <div className="group-create-panel">
                        <h3>Create a group</h3>
                        <div className="form-group" style={{ maxWidth: 320, marginBottom: "1rem" }}>
                            <label>Group name</label>
                            <input
                                type="text"
                                placeholder="e.g. Team Alpha"
                                value={groupName}
                                onChange={(e) => setGroupName(e.target.value)}
                                autoFocus
                            />
                        </div>
                        <h3>Add members</h3>
                        <div className="group-member-list">
                            {connectedUsers.length === 0 && (
                                <div style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>No other users online.</div>
                            )}
                            {connectedUsers.map((uid) => (
                                <label key={uid} className="group-member-item">
                                    <input
                                        type="checkbox"
                                        checked={groupMembers.includes(uid)}
                                        onChange={(e) =>
                                            setGroupMembers((m) =>
                                                e.target.checked ? [...m, uid] : m.filter((x) => x !== uid)
                                            )
                                        }
                                    />
                                    <span>👤 {userNames[uid] || uid}</span>
                                </label>
                            ))}
                        </div>
                        <button
                            className="btn"
                            disabled={!groupName.trim() || groupMembers.length === 0}
                            onClick={createGroup}
                        >
                            Create Group
                        </button>
                    </div>
                </div>
            ) : activeRoom ? (
                <div className="chat-panel">
                    {/* Header */}
                    <div className="chat-header">
                        <div className={`chat-avatar${activeRoom.type === "group" ? " group" : ""}`}>
                            {activeRoom.type === "group"
                                ? activeRoom.name.slice(0, 2).toUpperCase()
                                : roomDisplayName(activeRoom).slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                            <div style={{ fontWeight: 600 }}>{roomDisplayName(activeRoom)}</div>
                            <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                                {activeRoom.type === "group"
                                    ? `${activeRoom.members.length} members · ${activeRoom.members.map((m) => userLabel(m)).join(", ")}`
                                    : "Online"}
                            </div>
                        </div>
                        {activeRoom.type === "group" && (
                            <button
                                className="btn btn-ghost btn-sm"
                                style={{ marginLeft: "auto", fontSize: "0.78rem" }}
                                onClick={() => { setShowAddMembers((v) => !v); setAddMemberIds([]); }}
                            >
                                {showAddMembers ? "✕ Cancel" : "+ Add members"}
                            </button>
                        )}
                        {activeRoom.type === "dm" && (
                            <>
                                <button
                                    className="btn btn-ghost btn-sm"
                                    style={{ marginLeft: "auto", fontSize: "0.78rem" }}
                                    onClick={() => startVideoCall('audio')}
                                    disabled={callStatus !== "idle"}
                                >
                                    {callStatus !== "idle" && callType === "audio" ? callStatus : "🎙 Voice"}
                                </button>
                                <button
                                    className="btn btn-ghost btn-sm"
                                    style={{ fontSize: "0.78rem" }}
                                    onClick={() => startVideoCall('video')}
                                    disabled={callStatus !== "idle"}
                                >
                                    {callStatus !== "idle" && callType === "video" ? callStatus : "📹 Video"}
                                </button>
                            </>
                        )}
                        <button
                            className="btn btn-ghost btn-sm"
                            style={{ fontSize: "0.78rem" }}
                            onClick={clearRoomMessages}
                        >
                            Clear chat
                        </button>
                    </div>

                    {callNotice && (
                        <div className="chat-call-notice">{callNotice}</div>
                    )}

                    {/* Add members picker (inline, below header) */}
                    {activeRoom.type === "group" && showAddMembers && (
                        <div style={{ padding: "0.75rem 1.25rem", borderBottom: "1px solid var(--border)", background: "#f8fafc" }}>
                            <div style={{ fontSize: "0.8rem", fontWeight: 600, marginBottom: "0.5rem" }}>Select users to add:</div>
                            {connectedUsers.filter((u) => !activeRoom.members.includes(u)).length === 0 ? (
                                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>No other online users to add.</div>
                            ) : (
                                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "0.65rem" }}>
                                    {connectedUsers
                                        .filter((u) => !activeRoom.members.includes(u))
                                        .map((uid) => (
                                            <label key={uid} style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.82rem", cursor: "pointer", background: addMemberIds.includes(uid) ? "#ede9fe" : "#fff", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "0.3rem 0.6rem" }}>
                                                <input
                                                    type="checkbox"
                                                    checked={addMemberIds.includes(uid)}
                                                    onChange={(e) =>
                                                        setAddMemberIds((m) =>
                                                            e.target.checked ? [...m, uid] : m.filter((x) => x !== uid)
                                                        )
                                                    }
                                                />
                                                👤 {userNames[uid] || uid}
                                            </label>
                                        ))}
                                </div>
                            )}
                            <button
                                className="btn btn-sm"
                                disabled={addMemberIds.length === 0}
                                onClick={submitAddMembers}
                            >
                                Add to group
                            </button>
                        </div>
                    )}

                    {/* Messages */}
                    <div className="chat-messages">
                        {activeMessages.length === 0 && (
                            <div style={{ textAlign: "center", color: "var(--text-muted)", marginTop: "3rem", fontSize: "0.9rem" }}>
                                No messages yet. Say hi! 👋
                            </div>
                        )}
                        {activeMessages.map((msg) => {
                            if (isSystemMessage(msg)) {
                                const isCallMsg = !msg.deletedAt && /^[📹🎙]/.test(msg.text);
                                const time = new Date(msg.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                                return (
                                    <div key={msg.id} className={`chat-system-message${isCallMsg ? " chat-system-call" : ""}`}>
                                        {msg.deletedAt ? "Message deleted" : msg.text}
                                        <span className="chat-system-time">{time}</span>
                                    </div>
                                );
                            }

                            const isSelf = msg.from === myId;
                            const time = new Date(msg.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                            const otherMemberId = activeRoom?.type === "dm"
                                ? activeRoom.members.find((m) => m !== myId)
                                : null;
                            const isRead = isSelf && otherMemberId
                                ? (msg.readBy ?? []).includes(otherMemberId)
                                : false;
                            return (
                                <div key={msg.id} className={`chat-bubble-wrap ${isSelf ? "self" : "other"}`}>
                                    {!isSelf && (
                                        <div className="chat-bubble-label">{userNames[msg.from] || msg.from}</div>
                                    )}
                                    {isSelf && !msg.deletedAt && (
                                        <button className="chat-message-action" onClick={() => deleteMessage(msg.id)}>
                                            Delete
                                        </button>
                                    )}
                                    <div className={`chat-bubble ${isSelf ? "chat-bubble-self" : "chat-bubble-other"}`}>
                                        {msg.deletedAt ? <span className="chat-message-deleted">Message deleted</span> : msg.text}
                                        <div style={{ fontSize: "0.68rem", opacity: 0.65, marginTop: "0.25rem", textAlign: isSelf ? "right" : "left", display: "flex", alignItems: "center", justifyContent: isSelf ? "flex-end" : "flex-start", gap: "0.25rem" }}>
                                            {time}
                                            {isSelf && !msg.deletedAt && (
                                                <span className={`chat-read-tick ${isRead ? "read" : "sent"}`}>
                                                    {isRead ? "✓✓" : "✓"}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Input */}
                    <div className="chat-input-bar">
                        <input
                            className="chat-input"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                            placeholder="Type a message..."
                            autoFocus
                        />
                        <button className="btn btn-sm" onClick={sendMessage}>Send</button>
                    </div>
                </div>
            ) : (
                <div className="chat-panel">
                    <div className="chat-empty-panel">
                        <div className="chat-empty-icon">💬</div>
                        <p>Select a conversation or accept a chat invite</p>
                    </div>
                </div>
            )}

            {(incomingCall || callStatus !== "idle") && (
                <div className="chat-call-overlay">
                    <div className="chat-call-card">
                        <div className="chat-call-header">
                            <strong>
                                {incomingCall
                                    ? `${userLabel(incomingCall.from)} is ${callType === "audio" ? "voice calling" : "video calling"}...`
                                    : `${currentCallPeerName || "Contact"} · ${callType === "audio" ? "Voice" : "Video"} · ${callStatus}`}
                            </strong>
                        </div>
                        {callType === "video" && (
                            <div className="chat-call-videos">
                                <video ref={remoteVideoRef} className="chat-call-video remote" autoPlay playsInline />
                                <video ref={localVideoRef} className="chat-call-video local" autoPlay muted playsInline />
                            </div>
                        )}
                        <div className="chat-call-actions">
                            {incomingCall ? (
                                <>
                                    <button className="btn btn-sm btn-success" onClick={acceptIncomingCall}>Accept</button>
                                    <button className="btn btn-sm btn-danger" onClick={rejectIncomingCall}>Reject</button>
                                </>
                            ) : (
                                <>
                                    <button className={`btn btn-sm ${isMuted ? "btn-outline" : "btn-ghost"}`} onClick={toggleMute}>
                                        {isMuted ? "Unmute" : "Mute"}
                                    </button>
                                    {callType === "video" && (
                                        <button className={`btn btn-sm ${isCameraOff ? "btn-outline" : "btn-ghost"}`} onClick={toggleCamera}>
                                            {isCameraOff ? "Camera on" : "Camera off"}
                                        </button>
                                    )}
                                    <button className="btn btn-sm btn-danger" onClick={endCurrentCall}>End call</button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
