import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Box, IconButton, Popover, Tooltip, Typography, ButtonBase } from '@mui/material';
import { Bell, BellOff } from 'lucide-react';
import type { NotificationView } from '@loons-santa/shared';
import { api } from '@/services/api';
import { timeAgo } from '@/utils/time';
import { colors, fonts, glass } from '@/theme/tokens';
import { useAudio } from '@/context/AudioProvider';

const KEY = ['notifications'];

export function NotificationsMenu() {
  const navigate = useNavigate();
  const { play } = useAudio();
  const queryClient = useQueryClient();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { data: items = [] } = useQuery({
    queryKey: KEY,
    queryFn: async () => (await api.get<NotificationView[]>('/notifications')).data,
    refetchInterval: 30_000,
  });
  const markRead = useMutation({
    mutationFn: (ids?: string[]) => api.post('/notifications/read', ids ? { ids } : {}),
    onMutate: (ids) => queryClient.setQueryData<NotificationView[]>(KEY, (xs = []) => xs.map((n) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n))),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  const unread = items.filter((n) => !n.read).length;

  return (
    <>
      <Tooltip title="Notifications">
        <IconButton aria-label={`Notifications, ${unread} unread`} onClick={(e) => { play('click'); setAnchor(e.currentTarget); }} sx={{ color: colors.snow }}>
          <Badge badgeContent={unread} color="secondary" overlap="circular" sx={{ '& .MuiBadge-badge': { fontFamily: fonts.ui, fontWeight: 700 } }}>
            <Bell size={20} strokeWidth={1.75} />
          </Badge>
        </IconButton>
      </Tooltip>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { ...glass, background: 'rgba(16,27,53,.95)', mt: 1, width: 360, maxWidth: 'calc(100vw - 24px)', borderRadius: '20px', overflow: 'hidden' } } }}
      >
        <Box sx={{ px: 2.5, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(216,174,97,.14)' }}>
          <Typography variant="h5">Notifications</Typography>
          <ButtonBase disabled={!unread} onClick={() => markRead.mutate(undefined)} sx={{ fontFamily: fonts.ui, fontSize: 12, color: unread ? colors.gold : 'text.disabled', borderRadius: 1, px: 1, py: 0.5 }}>
            Mark all read
          </ButtonBase>
        </Box>
        <Box sx={{ maxHeight: 420, overflowY: 'auto' }}>
          {items.length === 0 && (
            <Box sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
              <BellOff size={26} strokeWidth={1.5} />
              <Typography sx={{ mt: 1, fontSize: 14 }}>All quiet in the village.</Typography>
            </Box>
          )}
          {items.map((n) => (
            <ButtonBase
              key={n.id}
              onClick={() => {
                if (!n.read) markRead.mutate([n.id]);
                setAnchor(null);
                navigate(n.link);
              }}
              sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, width: '100%', textAlign: 'left', px: 2.5, py: 1.75, '&:hover': { background: 'rgba(216,174,97,.08)' } }}
            >
              <Box sx={{ mt: 0.9, width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: n.read ? 'transparent' : colors.ruby, boxShadow: n.read ? 'none' : '0 0 10px rgba(185,54,67,.8)' }} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontFamily: fonts.ui, fontWeight: 600, fontSize: 14, color: n.read ? 'text.secondary' : colors.white }}>{n.title}</Typography>
                <Typography sx={{ fontSize: 13, color: 'text.secondary', overflowWrap: 'anywhere' }}>{n.body}</Typography>
                <Typography sx={{ fontSize: 11, color: colors.gold, mt: 0.5, fontFamily: fonts.ui }}>{timeAgo(n.createdAt)}</Typography>
              </Box>
            </ButtonBase>
          ))}
        </Box>
      </Popover>
    </>
  );
}
