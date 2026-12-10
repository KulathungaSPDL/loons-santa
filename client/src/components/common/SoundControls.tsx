import { IconButton, Stack, Tooltip } from '@mui/material';
import { Music, Music2, Volume2, VolumeX } from 'lucide-react';
import { useAudio } from '@/context/AudioProvider';
import { colors, glass } from '@/theme/tokens';

const btnSx = (active: boolean) => ({
  ...glass,
  width: 42,
  height: 42,
  color: active ? colors.gold : 'rgba(245,235,214,.75)',
  borderColor: active ? 'rgba(216,174,97,.55)' : 'rgba(216,174,97,.16)',
  '&:hover': { background: 'rgba(216,174,97,.14)' },
});

export function SoundControls() {
  const { soundOn, musicOn, toggleSound, toggleMusic } = useAudio();
  return (
    <Stack direction="row" spacing={1}>
      <Tooltip title={musicOn ? 'Pause music' : 'Play Christmas music'}>
        <IconButton aria-pressed={musicOn} aria-label={musicOn ? 'Pause music' : 'Play music'} onClick={toggleMusic} sx={btnSx(musicOn)}>
          {musicOn ? <Music2 size={18} strokeWidth={1.75} /> : <Music size={18} strokeWidth={1.75} />}
        </IconButton>
      </Tooltip>
      <Tooltip title={soundOn ? 'Mute sound effects' : 'Turn on sound effects'}>
        <IconButton aria-pressed={soundOn} aria-label={soundOn ? 'Mute sound effects' : 'Turn on sound effects'} onClick={toggleSound} sx={btnSx(soundOn)}>
          {soundOn ? <Volume2 size={18} strokeWidth={1.75} /> : <VolumeX size={18} strokeWidth={1.75} />}
        </IconButton>
      </Tooltip>
    </Stack>
  );
}
