import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Box, Button, ButtonBase, Slider, TextField, Tooltip, Typography } from '@mui/material';
import { Camera, CameraOff, Download, ImagePlus, ShieldCheck, Trash2 } from 'lucide-react';
import { FeaturePage, rise, surface } from '@/components/common/FeaturePage';
import { useToast } from '@/context/ToastProvider';
import { colors, fonts } from '@/theme/tokens';
import { motion } from 'framer-motion';
import { CARD_H, CARD_W, FRAMES, drawFrame, photoRect, type FrameId } from './frames';

const STICKERS = ['🎅', '🤶', '🦌', '🎄', '⭐', '🎁', '❄️', '☃️', '🔔', '🍪', '🧣', '🕯️'];
type Sticker = { id: number; emoji: string; x: number; y: number; size: number };

export default function PhotoStudioPage() {
  const toast = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [photo, setPhoto] = useState<CanvasImageSource | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [frame, setFrame] = useState<FrameId>('garland');
  const [caption, setCaption] = useState('Merry Christmas!');
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const nextId = useRef(1);

  // Keep the latest state in a ref for the render loop.
  const state = useRef({ photo, cameraOn, frame, caption, stickers, selected });
  state.current = { photo, cameraOn, frame, caption, stickers, selected };

  useEffect(() => {
    const ctx = canvasRef.current!.getContext('2d')!;
    let raf = 0;
    const start = performance.now();
    const loop = () => {
      render(ctx, state.current, videoRef.current, (performance.now() - start) / 1000, false);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); stopCamera(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1600 } }, audio: false });
      streamRef.current = stream;
      videoRef.current!.srcObject = stream;
      await videoRef.current!.play();
      setPhoto(null);
      setCameraOn(true);
    } catch {
      toast({ tone: 'error', title: 'Camera unavailable', body: 'Allow camera access, or upload a photo instead.' });
    }
  }
  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }
  function snap() {
    const v = videoRef.current!;
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    const cx = c.getContext('2d')!;
    cx.translate(c.width, 0); cx.scale(-1, 1); // keep the mirror the user saw
    cx.drawImage(v, 0, 0);
    setPhoto(c);
    stopCamera();
  }
  function upload(file?: File) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast({ tone: 'error', title: 'Please choose an image file' }); return; }
    const img = new Image();
    img.onload = () => { setPhoto(img); stopCamera(); };
    img.src = URL.createObjectURL(file);
  }

  function addSticker(emoji: string) {
    const id = nextId.current++;
    setStickers((s) => [...s, { id, emoji, x: 0.3 + Math.random() * 0.4, y: 0.3 + Math.random() * 0.3, size: 0.16 }]);
    setSelected(id);
  }

  // Drag stickers directly on the canvas.
  const toCard = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  function onDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    const p = toCard(e);
    const hit = [...stickers].reverse().find((s) => Math.abs(p.x - s.x) < s.size * 0.55 && Math.abs(p.y - s.y) < (s.size * 0.55 * CARD_W) / CARD_H);
    setSelected(hit?.id ?? null);
    if (hit) { drag.current = { id: hit.id, dx: p.x - hit.x, dy: p.y - hit.y }; e.currentTarget.setPointerCapture(e.pointerId); }
  }
  function onMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drag.current) return;
    const p = toCard(e);
    const { id, dx, dy } = drag.current;
    setStickers((s) => s.map((st) => (st.id === id ? { ...st, x: Math.min(1, Math.max(0, p.x - dx)), y: Math.min(1, Math.max(0, p.y - dy)) } : st)));
  }

  function download() {
    const c = document.createElement('canvas');
    c.width = CARD_W; c.height = CARD_H;
    render(c.getContext('2d')!, { ...state.current, selected: null }, videoRef.current, 0, true);
    c.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'loons-santa-card.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast({ tone: 'success', title: 'Card downloaded', body: 'Share it with the team!' });
    }, 'image/png');
  }

  const sel = stickers.find((s) => s.id === selected);

  return (
    <FeaturePage overline="Photo Studio · Christmas Photo Booth" title="Photo Studio" description="Snap or upload a photo, pick a festive frame, add stickers and download your Christmas card." tint="#2B4C7E" maxWidth={1180}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) minmax(0,1fr)' }, gap: { xs: 3, md: 4 }, alignItems: 'start' }}>
        <motion.div {...rise(0.1)}>
          <Box sx={{ position: 'relative', maxWidth: 480, mx: 'auto' }}>
            <canvas
              ref={canvasRef} width={CARD_W} height={CARD_H}
              onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
              style={{ width: '100%', display: 'block', borderRadius: 18, boxShadow: '0 40px 80px -30px rgba(0,0,0,.9)', touchAction: 'none', cursor: sel ? 'grab' : 'default' }}
              aria-label="Christmas card preview"
            />
            <video ref={videoRef} playsInline muted style={{ display: 'none' }} />
            <Box sx={{ display: 'flex', gap: 1, mt: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
              {cameraOn ? (
                <>
                  <Button variant="gold" onClick={snap} startIcon={<Camera size={18} />}>Take photo</Button>
                  <Button variant="ghost" onClick={stopCamera} startIcon={<CameraOff size={18} />}>Cancel</Button>
                </>
              ) : (
                <>
                  <Button variant="ghost" onClick={startCamera} startIcon={<Camera size={18} />}>{photo ? 'Retake' : 'Use camera'}</Button>
                  <Button variant="ghost" component="label" startIcon={<ImagePlus size={18} />}>
                    Upload photo
                    <input hidden type="file" accept="image/*" onChange={(e) => upload(e.target.files?.[0])} />
                  </Button>
                </>
              )}
            </Box>
          </Box>
        </motion.div>

        <Box sx={{ display: 'grid', gap: 2.5 }}>
          <motion.div {...rise(0.2)}>
            <Box sx={{ ...surface, p: { xs: 2.5, md: 3 } }}>
              <Heading>Frame</Heading>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 1 }}>
                {FRAMES.map((f) => (
                  <Tooltip key={f.id} title={f.name}>
                    <ButtonBase onClick={() => setFrame(f.id)} aria-pressed={frame === f.id} aria-label={f.name}
                      sx={{ aspectRatio: '4 / 5', borderRadius: '12px', overflow: 'hidden', border: `2px solid ${frame === f.id ? colors.gold : 'rgba(245,235,214,.1)'}`, boxShadow: frame === f.id ? '0 0 0 3px rgba(216,174,97,.25)' : 'none', transition: 'all .2s' }}>
                      <FrameThumb id={f.id} />
                    </ButtonBase>
                  </Tooltip>
                ))}
              </Box>
              <TextField fullWidth label="Caption" value={caption} onChange={(e) => setCaption(e.target.value.slice(0, 40))} sx={{ mt: 2.5 }} helperText={`${caption.length} / 40`} />
            </Box>
          </motion.div>

          <motion.div {...rise(0.28)}>
            <Box sx={{ ...surface, p: { xs: 2.5, md: 3 } }}>
              <Heading>Stickers</Heading>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0,1fr))', gap: 1 }}>
                {STICKERS.map((s) => (
                  <ButtonBase key={s} onClick={() => addSticker(s)} aria-label={`Add sticker ${s}`} sx={{ aspectRatio: '1', borderRadius: '14px', fontSize: 28, background: 'rgba(245,235,214,.04)', border: '1px solid rgba(245,235,214,.08)', transition: 'transform .2s', '&:hover': { transform: 'scale(1.1) rotate(-6deg)', borderColor: 'rgba(216,174,97,.4)' } }}>{s}</ButtonBase>
                ))}
              </Box>
              {sel ? (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 2.5 }}>
                  <Typography sx={{ fontSize: 26 }}>{sel.emoji}</Typography>
                  <Slider value={sel.size} min={0.06} max={0.45} step={0.01} aria-label="Sticker size" onChange={(_, v) => setStickers((st) => st.map((x) => (x.id === sel.id ? { ...x, size: v as number } : x)))} sx={{ flex: 1, color: colors.gold }} />
                  <Tooltip title="Remove sticker"><Button variant="ghost" size="small" onClick={() => { setStickers((st) => st.filter((x) => x.id !== sel.id)); setSelected(null); }} sx={{ minWidth: 0, px: 1.5 }}><Trash2 size={16} /></Button></Tooltip>
                </Box>
              ) : (
                <Typography sx={{ mt: 2, fontSize: 13, color: 'rgba(245,235,214,.55)' }}>Tap a sticker to add it, then drag it on the card. Tap a placed sticker to resize or remove it.</Typography>
              )}
            </Box>
          </motion.div>

          <motion.div {...rise(0.34)}>
            <Button fullWidth variant="gold" size="large" onClick={download} disabled={cameraOn} startIcon={<Download size={20} />} sx={{ minHeight: 56, fontSize: 16 }}>Download my card</Button>
            <Typography sx={{ mt: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.75, fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>
              <ShieldCheck size={14} /> Your photo never leaves your device. Nothing is uploaded.
            </Typography>
          </motion.div>
        </Box>
      </Box>
    </FeaturePage>
  );
}

const Heading = ({ children }: { children: string }) => <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white, mb: 1.5 }}>{children}</Typography>;

function FrameThumb({ id }: { id: FrameId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.save(); ctx.scale(0.16, 0.16);
    const bg = ctx.createLinearGradient(0, 0, 0, CARD_H); bg.addColorStop(0, '#3A4F80'); bg.addColorStop(1, '#1A2645');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, CARD_W, CARD_H);
    drawFrame(ctx, id, '', 0);
    ctx.restore();
  }, [id]);
  return <canvas ref={ref} width={CARD_W * 0.16} height={CARD_H * 0.16} style={{ width: '100%', height: '100%', display: 'block' }} />;
}

/** Draws the whole card: photo (cover-fit), frame, stickers, caption. */
function render(
  ctx: CanvasRenderingContext2D,
  s: { photo: CanvasImageSource | null; cameraOn: boolean; frame: FrameId; caption: string; stickers: Sticker[]; selected: number | null },
  video: HTMLVideoElement | null,
  t: number,
  exporting: boolean,
) {
  ctx.clearRect(0, 0, CARD_W, CARD_H);
  const r = photoRect(s.frame);
  const src: CanvasImageSource | null = s.cameraOn && video && video.readyState >= 2 ? video : s.photo;
  if (src) {
    const sw = src instanceof HTMLVideoElement ? src.videoWidth : (src as HTMLImageElement | HTMLCanvasElement).width;
    const sh = src instanceof HTMLVideoElement ? src.videoHeight : (src as HTMLImageElement | HTMLCanvasElement).height;
    const scale = Math.max(r.w / sw, r.h / sh);
    const dw = sw * scale, dh = sh * scale;
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    if (src === video) { ctx.translate(r.x + r.w, 0); ctx.scale(-1, 1); ctx.drawImage(src, (r.w - dw) / 2, r.y + (r.h - dh) / 2, dw, dh); }
    else ctx.drawImage(src, r.x + (r.w - dw) / 2, r.y + (r.h - dh) / 2, dw, dh);
    ctx.restore();
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, CARD_H);
    bg.addColorStop(0, '#22345E'); bg.addColorStop(1, '#101B35');
    ctx.fillStyle = bg; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(245,235,214,.75)'; ctx.textAlign = 'center';
    ctx.font = '120px serif'; ctx.fillText('📸', CARD_W / 2, r.y + r.h / 2 - 20);
    ctx.font = '600 30px "Inter", sans-serif'; ctx.fillText('Use your camera or upload a photo', CARD_W / 2, r.y + r.h / 2 + 60);
  }
  drawFrame(ctx, s.frame, s.caption, t);
  for (const st of s.stickers) {
    const px = st.size * CARD_W;
    ctx.font = `${px}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(st.emoji, st.x * CARD_W, st.y * CARD_H);
    if (!exporting && st.id === s.selected) {
      ctx.save(); ctx.setLineDash([10, 8]); ctx.strokeStyle = '#E9CF98'; ctx.lineWidth = 3;
      ctx.strokeRect(st.x * CARD_W - px * 0.6, st.y * CARD_H - px * 0.6, px * 1.2, px * 1.2); ctx.restore();
    }
  }
  ctx.textBaseline = 'alphabetic';
}
