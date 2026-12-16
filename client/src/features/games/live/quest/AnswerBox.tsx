import { useState } from 'react';
import { Box, Button, TextField } from '@mui/material';
import { KeyRound } from 'lucide-react';
import { fonts } from '@/theme/tokens';
import type { Q } from './kit';

/** A text answer for a puzzle. Calls onWrong when the server says no. */
export function AnswerBox({ quest, label, placeholder, disabled, extra, onWrong, compact }: { quest: Q; label: string; placeholder: string; disabled?: boolean; extra?: object; onWrong?: () => void; compact?: boolean }) {
  const [text, setText] = useState('');
  return (
    <Box component="form" onSubmit={(e: React.FormEvent) => { e.preventDefault(); if (!text.trim()) return; quest('answer', { text, ...extra }).then(() => setText('')).catch(() => onWrong?.()); }}
      sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', p: compact ? 0 : 1, borderRadius: '18px', background: compact ? 'transparent' : 'rgba(5,8,22,.6)', border: compact ? 'none' : '1px solid rgba(216,174,97,.3)' }}>
      <TextField value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} disabled={disabled} size={compact ? 'small' : 'medium'}
        inputProps={{ 'aria-label': label, style: { fontFamily: fonts.mono, fontWeight: 700, letterSpacing: '.18em', textTransform: 'uppercase', fontSize: compact ? 15 : 18 } }} sx={{ flex: 1, minWidth: 180 }} />
      <Button type="submit" variant="gold" size={compact ? 'medium' : 'large'} disabled={disabled || !text.trim()} startIcon={<KeyRound size={18} />}>{label}</Button>
    </Box>
  );
}
