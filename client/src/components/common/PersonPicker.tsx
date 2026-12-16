import { Autocomplete, Box, TextField, Typography } from '@mui/material';
import type { PersonSummary } from '@loons-santa/shared';
import { Bauble } from './Bauble';
import { useDirectory } from '@/hooks/useVillage';
import { initials } from '@/hooks/useMe';
import { isLight } from '@/utils/color';
import { colors, fonts } from '@/theme/tokens';

export function PersonAvatar({ person, size = 32 }: { person: Pick<PersonSummary, 'name' | 'avatarColor'>; size?: number }) {
  return (
    <Bauble color={person.avatarColor} size={size}>
      <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: size * 0.32, color: isLight(person.avatarColor) ? colors.night : colors.white }}>{initials(person.name)}</Typography>
    </Bauble>
  );
}

/** Searchable colleague picker with ornament avatars. */
export function PersonPicker({ value, onChange, label = 'Choose a colleague', error, helperText, disabledIds, disabledNote = 'Not available' }: { value: PersonSummary | null; onChange: (p: PersonSummary | null) => void; label?: string; error?: boolean; helperText?: string; disabledIds?: string[]; disabledNote?: string }) {
  const { data = [], isPending } = useDirectory();
  return (
    <Autocomplete
      options={data}
      loading={isPending}
      value={value}
      onChange={(_, v) => onChange(v)}
      getOptionLabel={(p) => p.name}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      getOptionDisabled={(p) => !!disabledIds?.includes(p.id)}
      renderOption={({ key, ...props }, p) => (
        <Box component="li" key={key} {...props} sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <PersonAvatar person={p} size={30} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{p.name}</Typography>
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{disabledIds?.includes(p.id) ? disabledNote : [p.title, p.team].filter(Boolean).join(' · ')}</Typography>
          </Box>
        </Box>
      )}
      slotProps={{ paper: { sx: { background: colors.night2, border: '1px solid rgba(216,174,97,.2)', borderRadius: '14px', mt: 0.5 } } }}
      renderInput={(params) => <TextField {...params} label={label} error={error} helperText={helperText} />}
    />
  );
}
