import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, ButtonBase, CircularProgress, Dialog, IconButton, InputAdornment, MenuItem, Skeleton, TextField, Tooltip, Typography } from '@mui/material';
import { Copy, Eye, EyeOff, KeyRound, Mail, MapPin, Pencil, Phone, Plus, RotateCcw, Search, Trash2, UserPlus, Wand2 } from 'lucide-react';
import { CreateEmployeeSchema, ROLES, ROLE_LABELS, UpdateEmployeeSchema, hasRole, type Role, type UserSummary } from '@loons-santa/shared';
import { api, errorMessage } from '@/services/api';
import { useToast } from '@/context/ToastProvider';
import { useMe } from '@/hooks/useMe';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { USERS_KEY } from '@/services/queryKeys';
import { colors, fonts } from '@/theme/tokens';
import { panel } from './AdminOverview';
import { DrawEveryoneButton } from './DrawEveryoneButton';

const ROLE_STYLE: Record<Role, { fg: string; bg: string }> = {
  EMPLOYEE: { fg: 'rgba(245,235,214,.75)', bg: 'rgba(245,235,214,.07)' },
  MODERATOR: { fg: '#8FD9BC', bg: 'rgba(95,168,138,.14)' },
  ADMIN: { fg: '#F2A9B1', bg: 'rgba(185,54,67,.18)' },
  SUPER_ADMIN: { fg: colors.goldSoft, bg: 'rgba(216,174,97,.16)' },
};
const privileged = (r: Role) => r === 'ADMIN' || r === 'SUPER_ADMIN';

/** Strong, readable password: no look-alike characters. */
function generatePassword() {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '!@#$%*?'];
  const all = sets.join('');
  const pick = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length];
  const chars = [...sets.map(pick), ...Array.from({ length: 8 }, () => pick(all))];
  for (let i = chars.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join('');
}

type FormState = { name: string; email: string; password: string; title: string; team: string; role: Role; phone: string; address: string };
const empty: FormState = { name: '', email: '', password: '', title: '', team: '', role: 'EMPLOYEE', phone: '', address: '' };

/** Admin: the Loonslab team. Add, edit and remove members, and manage their logins. */
export default function EmployeesAdmin() {
  const me = useMe()!;
  const queryClient = useQueryClient();
  const toast = useToast();
  const [showRemoved, setShowRemoved] = useState(false);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<UserSummary | 'new' | null>(null);
  const [created, setCreated] = useState<{ name: string; email: string; password: string } | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'remove' | 'delete'; user: UserSummary } | null>(null);

  const { data: users, isPending } = useQuery({ queryKey: [...USERS_KEY, 'all'], queryFn: async () => (await api.get<UserSummary[]>('/users', { params: { includeRemoved: 1 } })).data });
  const refresh = () => queryClient.invalidateQueries({ queryKey: USERS_KEY });
  const fail = (err: unknown) => toast({ tone: 'error', title: errorMessage(err) });

  const canManage = (u: UserSummary) => me.role === 'SUPER_ADMIN' || !privileged(u.role);
  const roleOptions = ROLES.filter((r) => me.role === 'SUPER_ADMIN' || !privileged(r));

  const act = useMutation({
    mutationFn: async ({ kind, user }: { kind: 'remove' | 'delete' | 'restore'; user: UserSummary }) => {
      if (kind === 'remove') return api.delete(`/users/${user.id}`);
      if (kind === 'restore') return api.post(`/users/${user.id}/restore`);
      return api.delete(`/users/${user.id}/permanent`);
    },
    onSuccess: (_, { kind, user }) => {
      setConfirm(null);
      refresh();
      toast({ tone: 'success', title: { remove: `${user.name} removed from the team`, restore: `${user.name} is back on the team`, delete: `${user.name} deleted permanently` }[kind] });
    },
    onError: (err) => { setConfirm(null); fail(err); },
  });

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (users ?? [])
      .filter((u) => (showRemoved ? !u.isActive : u.isActive))
      .filter((u) => !q || [u.name, u.email, u.team, u.title, u.phone].some((f) => f.toLowerCase().includes(q)));
  }, [users, query, showRemoved]);
  const activeCount = users?.filter((u) => u.isActive).length ?? 0;
  const removedCount = users?.filter((u) => !u.isActive).length ?? 0;

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 2, flexWrap: 'wrap', mb: 3 }}>
        <Box sx={{ mr: 'auto', flex: '1 1 320px' }}>
          <Typography sx={{ fontFamily: fonts.ui, fontSize: 12.5, color: 'rgba(245,235,214,.5)' }}>People</Typography>
          <Typography component="h1" sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 32, md: 40 }, color: colors.white, lineHeight: 1.1 }}>Team members</Typography>
          <Typography sx={{ mt: 0.5, color: 'rgba(245,235,214,.6)', fontSize: 14.5, maxWidth: 660 }}>
            Everyone in Loonslab. Add people with their login email and password, keep phone and address up to date (used for Secret Santa deliveries), or remove people who have left.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
          <DrawEveryoneButton people={users?.filter((u) => u.isActive) ?? []} />
          <Button variant="gold" startIcon={<UserPlus size={17} />} onClick={() => setEditing('new')}>Add employee</Button>
        </Box>
      </Box>

      <Box sx={{ ...panel, overflow: 'hidden' }}>
        <Box sx={{ p: 2, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
          <TextField size="small" placeholder="Search name, email, team, phone" value={query} onChange={(e) => setQuery(e.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={15} /></InputAdornment> } }}
            sx={{ width: { xs: '100%', sm: 300 }, '& .MuiOutlinedInput-root': { borderRadius: '12px' } }} />
          <Box sx={{ display: 'flex', p: 0.5, borderRadius: 999, background: 'rgba(245,235,214,.05)', ml: { sm: 'auto' } }}>
            {[false, true].map((removed) => (
              <ButtonBase key={String(removed)} onClick={() => setShowRemoved(removed)}
                sx={{ px: 1.75, height: 32, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 600, fontSize: 12.5, color: showRemoved === removed ? colors.night : 'rgba(245,235,214,.7)', background: showRemoved === removed ? colors.gold : 'transparent' }}>
                {removed ? `Removed (${removedCount})` : `Active (${activeCount})`}
              </ButtonBase>
            ))}
          </Box>
        </Box>

        <Box sx={{ display: { xs: 'none', md: 'grid' }, gridTemplateColumns: '2fr 1.3fr 120px 1.1fr 1.6fr 96px', gap: 2, px: 2.5, py: 1.25, background: 'rgba(245,235,214,.025)', fontFamily: fonts.ui, fontSize: 12, fontWeight: 600, color: 'rgba(245,235,214,.55)' }}>
          <span>Name & login</span><span>Team</span><span>Role</span><span>Phone</span><span>Address</span><span />
        </Box>
        {isPending && Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={56} sx={{ mx: 2.5 }} />)}
        {list.map((u) => (
          <Box key={u.id} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr auto', md: '2fr 1.3fr 120px 1.1fr 1.6fr 96px' }, gap: { xs: 1, md: 2 }, alignItems: 'center', px: 2.5, py: 1.5, borderTop: '1px solid rgba(245,235,214,.06)', opacity: u.isActive ? 1 : 0.7, '&:hover': { background: 'rgba(216,174,97,.035)' } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
              <PersonAvatar person={u} size={34} />
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: 14, fontWeight: 600, color: colors.white }}>{u.name}{u.id === me.id && <Box component="span" sx={{ ml: 0.75, fontSize: 11.5, color: colors.gold }}>(you)</Box>}</Typography>
                <Typography noWrap sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>{u.email}</Typography>
              </Box>
            </Box>
            <Box sx={{ display: { xs: 'none', md: 'block' }, minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: 13.5 }}>{u.team || '—'}</Typography>
              <Typography noWrap sx={{ fontSize: 12, color: 'rgba(245,235,214,.5)' }}>{u.title}</Typography>
            </Box>
            <Box sx={{ display: { xs: 'none', md: 'block' } }}>
              <Box component="span" sx={{ px: 1, py: 0.35, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 600, fontSize: 11.5, whiteSpace: 'nowrap', color: ROLE_STYLE[u.role].fg, background: ROLE_STYLE[u.role].bg }}>{ROLE_LABELS[u.role]}</Box>
            </Box>
            <Typography noWrap sx={{ display: { xs: 'none', md: 'block' }, fontSize: 13, color: u.phone ? colors.snow : 'rgba(245,235,214,.35)' }}>{u.phone || '—'}</Typography>
            <Typography sx={{ display: { xs: 'none', md: '-webkit-box' }, WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontSize: 13, color: u.address ? colors.snow : 'rgba(245,235,214,.35)' }}>{u.address || '—'}</Typography>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.25 }}>
              {u.isActive ? (
                <>
                  <Tooltip title={canManage(u) ? 'Edit' : 'Only a Super Admin can edit admins'}>
                    <span><IconButton size="small" disabled={!canManage(u)} onClick={() => setEditing(u)} aria-label={`Edit ${u.name}`} sx={{ color: 'rgba(245,235,214,.65)', '&:hover': { color: colors.gold } }}><Pencil size={16} /></IconButton></span>
                  </Tooltip>
                  <Tooltip title={u.id === me.id ? 'You can’t remove yourself' : canManage(u) ? 'Remove from team' : 'Only a Super Admin can remove admins'}>
                    <span><IconButton size="small" disabled={u.id === me.id || !canManage(u)} onClick={() => setConfirm({ kind: 'remove', user: u })} aria-label={`Remove ${u.name}`} sx={{ color: 'rgba(245,235,214,.65)', '&:hover': { color: '#F2A9B1' } }}><Trash2 size={16} /></IconButton></span>
                  </Tooltip>
                </>
              ) : (
                <>
                  <Tooltip title="Restore to the team"><span><IconButton size="small" disabled={!canManage(u)} onClick={() => act.mutate({ kind: 'restore', user: u })} aria-label={`Restore ${u.name}`} sx={{ color: 'rgba(245,235,214,.65)', '&:hover': { color: '#8FD9BC' } }}><RotateCcw size={16} /></IconButton></span></Tooltip>
                  {hasRole(me.role, 'SUPER_ADMIN') && (
                    <Tooltip title="Delete permanently"><IconButton size="small" onClick={() => setConfirm({ kind: 'delete', user: u })} aria-label={`Delete ${u.name} permanently`} sx={{ color: 'rgba(245,235,214,.65)', '&:hover': { color: '#F2A9B1' } }}><Trash2 size={16} /></IconButton></Tooltip>
                  )}
                </>
              )}
            </Box>
          </Box>
        ))}
        {users && list.length === 0 && (
          <Typography sx={{ p: 5, textAlign: 'center', color: 'rgba(245,235,214,.5)' }}>{showRemoved ? 'Nobody has been removed.' : 'No one matches that search.'}</Typography>
        )}
      </Box>

      {/* Add / edit */}
      <Dialog open={!!editing} onClose={() => setEditing(null)} maxWidth="sm" fullWidth slotProps={{ paper: { sx: { ...panel, background: colors.night2, p: { xs: 2.5, sm: 3.5 } } } }}>
        {editing && (
          <EmployeeForm
            key={editing === 'new' ? 'new' : editing.id}
            user={editing === 'new' ? null : editing}
            roleOptions={roleOptions}
            isSelf={editing !== 'new' && editing.id === me.id}
            onCancel={() => setEditing(null)}
            onDone={(result) => {
              setEditing(null);
              refresh();
              if (result.created) setCreated(result.created);
              else toast({ tone: 'success', title: 'Changes saved', body: result.passwordChanged ? 'The new password is active. They were signed out everywhere.' : undefined });
            }}
          />
        )}
      </Dialog>

      {/* Login details after creating someone */}
      <Dialog open={!!created} onClose={() => setCreated(null)} maxWidth="xs" fullWidth slotProps={{ paper: { sx: { ...panel, background: colors.night2, p: 3 } } }}>
        {created && <LoginCard {...created} onClose={() => setCreated(null)} />}
      </Dialog>

      {/* Confirm remove / delete */}
      <Dialog open={!!confirm} onClose={() => !act.isPending && setConfirm(null)} maxWidth="xs" fullWidth slotProps={{ paper: { sx: { ...panel, background: colors.night2, p: 3, textAlign: 'center' } } }}>
        {confirm && (
          <>
            <Box sx={{ display: 'flex', justifyContent: 'center' }}><PersonAvatar person={confirm.user} size={56} /></Box>
            <Typography sx={{ mt: 1.5, fontFamily: fonts.display, fontWeight: 700, fontSize: 26, color: colors.white }}>
              {confirm.kind === 'remove' ? `Remove ${confirm.user.name}?` : `Delete ${confirm.user.name} permanently?`}
            </Typography>
            <Typography sx={{ mt: 1, color: 'text.secondary', fontSize: 14.5 }}>
              {confirm.kind === 'remove'
                ? 'They’ll be signed out and won’t be able to log in. Their points, letters and posts are kept, and you can restore them later.'
                : 'This erases their account and everything they created (points, letters, wishes, ornaments). It can’t be undone.'}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', mt: 3 }}>
              <Button variant="ghost" onClick={() => setConfirm(null)} disabled={act.isPending}>Cancel</Button>
              <Button variant="ruby" onClick={() => act.mutate(confirm)} disabled={act.isPending} startIcon={act.isPending ? <CircularProgress size={14} sx={{ color: '#fff' }} /> : <Trash2 size={15} />}>
                {confirm.kind === 'remove' ? 'Remove' : 'Delete permanently'}
              </Button>
            </Box>
          </>
        )}
      </Dialog>
    </Box>
  );
}

function EmployeeForm({ user, roleOptions, isSelf, onCancel, onDone }: {
  user: UserSummary | null;
  roleOptions: readonly Role[];
  isSelf: boolean;
  onCancel: () => void;
  onDone: (r: { created?: { name: string; email: string; password: string }; passwordChanged?: boolean }) => void;
}) {
  const isNew = !user;
  const [form, setForm] = useState<FormState>(user ? { name: user.name, email: user.email, password: '', title: user.title, team: user.team, role: user.role, phone: user.phone, address: user.address } : { ...empty, password: generatePassword() });
  const [showPw, setShowPw] = useState(isNew);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = useMutation({
    mutationFn: async () => {
      if (isNew) return (await api.post<UserSummary>('/users', form)).data;
      // Send only what changed; password only if a new one was typed.
      const changes = Object.fromEntries(Object.entries(form).filter(([k, v]) => (k === 'password' ? v !== '' : v !== (user as unknown as Record<string, unknown>)[k])));
      return (await api.patch<UserSummary>(`/users/${user!.id}`, changes)).data;
    },
    onSuccess: (saved) => onDone(isNew ? { created: { name: saved.name, email: saved.email, password: form.password } } : { passwordChanged: !!form.password }),
    onError: (err) => setServerError(errorMessage(err)),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const schema = isNew ? CreateEmployeeSchema : UpdateEmployeeSchema;
    const parsed = schema.safeParse(isNew ? form : { ...form, password: form.password || undefined });
    if (!parsed.success) {
      const errs: typeof errors = {};
      for (const i of parsed.error.issues) errs[i.path[0] as keyof FormState] ??= i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    save.mutate();
  };

  return (
    <Box component="form" onSubmit={submit} noValidate sx={{ display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        {user ? <PersonAvatar person={user} size={44} /> : <Box sx={{ width: 44, height: 44, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'rgba(216,174,97,.15)', color: colors.gold }}><Plus size={22} /></Box>}
        <Box>
          <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.2em', color: colors.gold }}>{isNew ? 'NEW TEAM MEMBER' : 'EDIT TEAM MEMBER'}</Typography>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 26, color: colors.white, lineHeight: 1.1 }}>{isNew ? 'Add employee' : user.name}</Typography>
        </Box>
      </Box>
      {serverError && <Alert severity="error">{serverError}</Alert>}

      <Section title="Profile" />
      <TextField label="Full name" value={form.name} onChange={set('name')} error={!!errors.name} helperText={errors.name} required autoFocus={isNew} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
        <TextField label="Job title" value={form.title} onChange={set('title')} error={!!errors.title} helperText={errors.title} />
        <TextField label="Team" value={form.team} onChange={set('team')} error={!!errors.team} helperText={errors.team} />
      </Box>
      <TextField select label="Role" value={form.role} onChange={set('role')} disabled={isSelf} helperText={isSelf ? 'You can’t change your own role.' : roleOptions.length < 4 ? 'Only a Super Admin can create admins.' : undefined}>
        {roleOptions.map((r) => <MenuItem key={r} value={r}>{ROLE_LABELS[r]}</MenuItem>)}
        {!roleOptions.includes(form.role) && <MenuItem value={form.role} disabled>{ROLE_LABELS[form.role]}</MenuItem>}
      </TextField>

      <Section title="Login" />
      <TextField label="Login email" type="email" value={form.email} onChange={set('email')} error={!!errors.email} helperText={errors.email ?? 'They sign in with this email.'} required
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><Mail size={16} /></InputAdornment> } }} />
      <TextField
        label={isNew ? 'Password' : 'New password (optional)'} type={showPw ? 'text' : 'password'} value={form.password} onChange={set('password')}
        error={!!errors.password} helperText={errors.password ?? (isNew ? 'At least 8 characters. Share it with them privately.' : 'Leave empty to keep their current password. Setting one signs them out everywhere.')}
        required={isNew} autoComplete="new-password"
        slotProps={{
          input: {
            startAdornment: <InputAdornment position="start"><KeyRound size={16} /></InputAdornment>,
            endAdornment: (
              <InputAdornment position="end">
                <Tooltip title="Generate a strong password"><IconButton size="small" onClick={() => { setForm((f) => ({ ...f, password: generatePassword() })); setShowPw(true); }} aria-label="Generate password"><Wand2 size={16} /></IconButton></Tooltip>
                <IconButton size="small" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Hide password' : 'Show password'}>{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</IconButton>
              </InputAdornment>
            ),
          },
        }}
      />

      <Section title="Contact (used for Secret Santa deliveries)" />
      <TextField label="Phone" value={form.phone} onChange={set('phone')} error={!!errors.phone} helperText={errors.phone} placeholder="+94 77 123 4567"
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><Phone size={16} /></InputAdornment> } }} />
      <TextField label="Address" multiline minRows={2} value={form.address} onChange={set('address')} error={!!errors.address} helperText={errors.address} placeholder="House no., street, city"
        slotProps={{ input: { startAdornment: <InputAdornment position="start" sx={{ alignSelf: 'flex-start', mt: 1.25 }}><MapPin size={16} /></InputAdornment> } }} />

      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 1 }}>
        <Button variant="ghost" onClick={onCancel} disabled={save.isPending}>Cancel</Button>
        <Button type="submit" variant="gold" disabled={save.isPending} startIcon={save.isPending ? <CircularProgress size={14} sx={{ color: colors.night }} /> : isNew ? <UserPlus size={16} /> : undefined}>
          {isNew ? 'Add employee' : 'Save changes'}
        </Button>
      </Box>
    </Box>
  );
}

const Section = ({ title }: { title: string }) => (
  <Typography sx={{ mt: 0.5, fontFamily: fonts.ui, fontSize: 11, fontWeight: 700, letterSpacing: '.16em', textTransform: 'uppercase', color: 'rgba(245,235,214,.5)' }}>{title}</Typography>
);

/** Shown once after creating someone, so the admin can pass on the login. */
function LoginCard({ name, email, password, onClose }: { name: string; email: string; password: string; onClose: () => void }) {
  const toast = useToast();
  const text = `Hi ${name.split(' ')[0]}! Your Loons Santa login:\nWebsite: ${window.location.origin}/login\nEmail: ${email}\nPassword: ${password}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast({ tone: 'success', title: 'Login details copied' }); }
    catch { toast({ tone: 'error', title: 'Couldn’t copy. Select the text instead.' }); }
  };
  return (
    <Box>
      <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.2em', color: colors.gold }}>EMPLOYEE ADDED</Typography>
      <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 26, color: colors.white, lineHeight: 1.15 }}>{name} can now sign in</Typography>
      <Box sx={{ mt: 2, p: 2, borderRadius: '12px', background: 'rgba(6,12,30,.55)', border: '1px solid rgba(216,174,97,.25)', fontFamily: '"JetBrains Mono", Consolas, monospace', fontSize: 13.5, lineHeight: 1.8, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: colors.snow, userSelect: 'all' }}>
        {text}
      </Box>
      <Typography sx={{ mt: 1.5, fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>This password isn’t shown again. Send it privately (not in a group chat). They can ask you to set a new one any time.</Typography>
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2.5 }}>
        <Button variant="ghost" onClick={onClose}>Done</Button>
        <Button variant="gold" startIcon={<Copy size={15} />} onClick={copy}>Copy login details</Button>
      </Box>
    </Box>
  );
}
