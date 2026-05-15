import { useEffect, useState } from 'react';
import { Title, useDataProvider } from 'react-admin';
import { Card, CardContent, Typography, Box, Grid } from '@mui/material';
import PeopleIcon from '@mui/icons-material/People';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PauseCircleIcon from '@mui/icons-material/PauseCircle';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';

interface StatCardProps {
    title: string;
    value: number;
    icon: React.ReactNode;
    color: string;
}

const StatCard = ({ title, value, icon, color }: StatCardProps) => (
    <Card sx={{ height: '100%', borderLeft: `4px solid ${color}` }}>
        <CardContent>
            <Box display="flex" alignItems="center" gap={2}>
                <Box sx={{ color, fontSize: 40 }}>{icon}</Box>
                <Box>
                    <Typography variant="h4" fontWeight={700}>{value}</Typography>
                    <Typography variant="body2" color="text.secondary">{title}</Typography>
                </Box>
            </Box>
        </CardContent>
    </Card>
);

interface UserRecord {
    id: string;
    name: string;
    email: string;
    role: string;
    status: string;
}

export const Dashboard = () => {
    const dataProvider = useDataProvider();
    const [users, setUsers] = useState<UserRecord[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        dataProvider
            .getList('users', { pagination: { page: 1, perPage: 1000 }, sort: { field: 'name', order: 'ASC' }, filter: {} })
            .then(({ data }) => {
                setUsers(data as UserRecord[]);
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, [dataProvider]);

    const total = users.length;
    const active = users.filter((u) => u.status === 'ACTIVE').length;
    const suspended = users.filter((u) => u.status === 'SUSPENDED').length;
    const pending = users.filter((u) => u.status === 'PENDING').length;

    const recent = [...users].slice(0, 5);

    return (
        <Box p={3}>
            <Title title="Dashboard" />

            <Typography variant="h5" fontWeight={700} mb={3}>
                Overview
            </Typography>

            <Grid container spacing={3} mb={4}>
                <Grid item xs={12} sm={6} md={3}>
                    <StatCard title="Total Users" value={loading ? 0 : total} icon={<PeopleIcon fontSize="inherit" />} color="#6366f1" />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <StatCard title="Active" value={loading ? 0 : active} icon={<CheckCircleIcon fontSize="inherit" />} color="#16a34a" />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <StatCard title="Suspended" value={loading ? 0 : suspended} icon={<PauseCircleIcon fontSize="inherit" />} color="#dc2626" />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <StatCard title="Pending" value={loading ? 0 : pending} icon={<HourglassEmptyIcon fontSize="inherit" />} color="#ca8a04" />
                </Grid>
            </Grid>

            <Card>
                <CardContent>
                    <Typography variant="h6" fontWeight={600} mb={2}>Recent Users</Typography>
                    {loading ? (
                        <Typography color="text.secondary">Loading…</Typography>
                    ) : recent.length === 0 ? (
                        <Typography color="text.secondary">No users yet.</Typography>
                    ) : (
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
                                    {['Name', 'Email', 'Role', 'Status'].map((h) => (
                                        <th key={h} style={{ textAlign: 'left', padding: '8px', fontSize: '0.78rem', fontWeight: 700, color: '#6b7280', textTransform: 'uppercase' }}>
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {recent.map((u) => (
                                    <tr key={u.id} style={{ borderBottom: '1px solid #f3f4f6', cursor: 'pointer' }}>
                                        <td style={{ padding: '12px 8px', fontWeight: 500 }}>{u.name}</td>
                                        <td style={{ padding: '12px 8px', color: '#6b7280' }}>{u.email}</td>
                                        <td style={{ padding: '12px 8px' }}>
                                            <span style={{
                                                background: u.role === 'ADMIN' ? '#ede9fe' : u.role === 'MODERATOR' ? '#dbeafe' : '#f3f4f6',
                                                color: u.role === 'ADMIN' ? '#7c3aed' : u.role === 'MODERATOR' ? '#1d4ed8' : '#374151',
                                                borderRadius: 999, padding: '2px 10px', fontSize: '0.75rem', fontWeight: 600,
                                            }}>
                                                {u.role}
                                            </span>
                                        </td>
                                        <td style={{ padding: '12px 8px' }}>
                                            <span style={{
                                                color: u.status === 'ACTIVE' ? '#16a34a' : u.status === 'SUSPENDED' ? '#dc2626' : '#ca8a04',
                                                fontWeight: 600, fontSize: '0.78rem',
                                            }}>
                                                {u.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </CardContent>
            </Card>
        </Box>
    );
};
