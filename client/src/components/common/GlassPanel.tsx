import { Box, type BoxProps } from '@mui/material';
import { forwardRef } from 'react';
import { glass, radii, shadows } from '@/theme/tokens';

export const GlassPanel = forwardRef<HTMLDivElement, BoxProps>(function GlassPanel({ sx, ...rest }, ref) {
  return (
    <Box
      ref={ref}
      sx={{ ...glass, WebkitBackdropFilter: glass.backdropFilter, borderRadius: `${radii.md}px`, boxShadow: shadows.soft, ...sx }}
      {...rest}
    />
  );
});
