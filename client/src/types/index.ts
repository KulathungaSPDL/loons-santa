export type BuildingId =
  | 'santa-room'
  | 'games'
  | 'wish-wall'
  | 'christmas-tree'
  | 'photo-studio'
  | 'awards'
  | 'stadium'
  | 'gift-shop';

export interface Building {
  id: BuildingId;
  name: string;
  activity: string;
  description: string;
  route: string;
  /** Primary + accent colours used by both the 3D model and 2D art. */
  color: string;
  accent: string;
  /** Position on the village ring (angle in degrees, radius in world units). */
  angle: number;
  /** Direction the front door faces, in degrees (0 = towards the visitor). */
  facing: number;
  radius: number;
  phase: number;
  upcoming: string[];
}
