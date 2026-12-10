import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Typography } from '@mui/material';
import { Snowman } from '@/components/characters/Characters';
import { Snowfall } from '@/components/animations/Snowfall';
import { colors } from '@/theme/tokens';

export default function NotFoundPage() {
  return (
    <Box component="main" sx={{ position: 'relative', minHeight: '100svh', display: 'grid', placeItems: 'center', textAlign: 'center', px: 3, background: `linear-gradient(180deg, ${colors.nightDeep}, ${colors.night})`, overflow: 'hidden' }}>
      <Snowfall density={0.7} zIndex={0} />
      <Box sx={{ position: 'relative' }}>
        <Box sx={{ width: 140, mx: 'auto' }}><Snowman size={999} width="100%" /></Box>
        <Typography variant="h2" sx={{ mt: 2, color: colors.white }}>Lost in the snow</Typography>
        <Typography sx={{ color: 'text.secondary', mt: 1, mb: 3 }}>Even the snowman can’t find this page. Let’s get you back to the village.</Typography>
        <Button component={RouterLink} to="/village" variant="gold">Back to the village</Button>
      </Box>
    </Box>
  );
}
