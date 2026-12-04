// Icons for what Lemma can wear, drawn like Lucide's (24×24, round strokes in
// the current colour), for the things Lucide has no icon for.
import type { SVGProps } from "react";

type IconProps = { size?: number; strokeWidth?: number };

function Icon({ size = 20, strokeWidth = 1.5, children, ...rest }: IconProps & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

/** A baseball cap: the crown, its seam and button, and the peak. */
export const CapIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 15a8 8 0 0 1 16 0" />
    <path d="M12 7c-1.8 2-2.6 4.8-2.6 8" />
    <path d="M3 15h18.2c1.1 0 1.4 1.8.3 2.1-3.1.8-6.2.9-9.5.9" />
    <circle cx="12" cy="6.6" r=".6" />
  </Icon>
);

/** A knitted beanie: the crown, a ribbed cuff and a bobble. */
export const BeanieIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="4.5" r="1.5" />
    <path d="M5 15c0-5 3-8.5 7-8.5s7 3.5 7 8.5" />
    <rect x="4" y="15" width="16" height="4" rx="1" />
    <path d="M8.5 15v4M12 15v4M15.5 15v4" />
  </Icon>
);

/** A fedora: the pinched crown, its band and a wide brim. */
export const FedoraIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2 16.5c3 2 17 2 20 0" />
    <path d="M6 16.5 7.4 9.2c.4-1.6 1.9-2.2 3.1-1.2l1.5 1 1.5-1c1.2-1 2.7-.4 3.1 1.2L18 16.5" />
    <path d="M6.6 13.4h10.8" />
  </Icon>
);

/** A bow tie: two wings and the knot. */
export const BowTieIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10.5 10.6 4 7.5v9l6.5-3.1" />
    <path d="M13.5 10.6 20 7.5v9l-6.5-3.1" />
    <rect x="10.5" y="10" width="3" height="4" rx=".8" />
  </Icon>
);

/** A tie: the knot and the blade. */
export const TieIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 3H16L14 8H10ZM10 8H14L17 18L12 22L7 18Z" />
  </Icon>
);

/** A top hat: the tall crown, its band and the brim. */
export const TopHatIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3 18c3 1.6 15 1.6 18 0" />
    <path d="M7 17.6 6.5 5h11L17 17.6" />
    <path d="M6.9 13.5h10.2" />
  </Icon>
);

/** A watchmaker's loupe: a toothed eyepiece and its strap. */
export const LoupeIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="14" cy="12" r="4" />
    <circle cx="14" cy="12" r="7" strokeDasharray="2 1.7" />
    <path d="M7 12c-1.7-.8-3.2-.8-5 0" />
  </Icon>
);

/** A bolo tie: a cord through a gear clasp, with two ends. */
export const CogBoloIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 3c1 4 3.6 6 5 7.5M19 3c-1 4-3.6 6-5 7.5" />
    <circle cx="12" cy="13" r="3.2" strokeDasharray="1.6 1.2" />
    <path d="M10.8 16.2 10 22M13.2 16.2 14 22" />
  </Icon>
);

/** A soft scribe's cap with a feather. */
export const ScribeCapIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 16c-1.4-3.4 1.6-7 7.5-7 5.8 0 9.5 2.8 8.5 7" />
    <path d="M4 16c4.8 1.6 11.2 1.6 16 0" />
    <path d="M8 11C6.5 7.8 7 4.5 9.5 3c1.2 2.4 1 5.4-.2 7.4" />
  </Icon>
);

/** A ribbon bookmark with a split end. */
export const RibbonIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9 3h6v18l-3-3-3 3Z" />
    <path d="M9 7h6" />
  </Icon>
);

/** A deerstalker: a rounded crown with a peak front and back. */
export const DeerstalkerIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 15c-.5-5.5 2-9 6-9s6.500 3.500 6 9" />
    <path d="M2 16c2-1.500 4-1.500 5-1 3 1 7 1 10 0 1-.5 3-.5 5 1-2 .8-4 .8-5.500 0-3 .8-7 .8-10 0-1.500.8-3.500.8-4.500 0Z" />
    <path d="M12 6v8" />
  </Icon>
);

/** A helm with a dragon's crest. */
export const DragonHelmIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 19v-6a7 7 0 0 1 14 0v6" />
    <path d="M4 19h16M5 15h14" />
    <path d="M10 6c.5-2 2-3.500 5-3.500-1 1-.5 2-1.500 4" />
  </Icon>
);

/** Heavy round goggles and their strap. */
export const GogglesIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="7.500" cy="12" r="4.500" />
    <circle cx="16.500" cy="12" r="4.500" />
    <path d="M12 11.500h0M3 12H1.500M21 12h1.500" />
    <circle cx="7.500" cy="12" r="1.800" fill="currentColor" fillOpacity=".5" />
    <circle cx="16.500" cy="12" r="1.800" fill="currentColor" fillOpacity=".5" />
  </Icon>
);

/** A Renaissance half-mask. */
export const MaskIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.500 8c6-2.500 13-2.500 19 0 0 5-2.500 8.500-6 8.500-1.800 0-2.700-1.800-3.500-1.800s-1.700 1.800-3.500 1.800c-3.500 0-6-3.500-6-8.500Z" />
    <ellipse cx="8" cy="11" rx="2" ry="1.400" />
    <ellipse cx="16" cy="11" rx="2" ry="1.400" />
  </Icon>
);

/** A tall, winged collar with a jewel at its clasp. */
export const CollarIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 16C8 16 4 12 3 5c2.500 2.500 5 3.500 6 3 .3 2.500 1.500 4 3 4.500 1.500-.5 2.700-2 3-4.500 1 .5 3.500-.5 6-3-1 7-5 11-9 11Z" />
    <circle cx="12" cy="18.500" r="1.800" />
  </Icon>
);

export const BucketHatIcon = (p: IconProps) => <Icon {...p}><path d="M7.500 14 8.500 7c.2-1 1-1.500 2-1.500h3c1 0 1.800.5 2 1.500l1 7" /><path d="M7.500 14 3 18c5.500 1.800 12.500 1.800 18 0l-4.500-4" /><path d="M7.500 14c2.800.8 6.200.8 9 0" /></Icon>;
export const BeretIcon = (p: IconProps) => <Icon {...p}><path d="M4.500 15C1.800 11 6 6.500 12 6.500s11 3.500 7.800 8.500" /><path d="M4.500 15c4.500 1.800 10.500 1.800 15.300 0" /><path d="M5.500 15.500v1.800c4 1.400 9.500 1.400 13.300 0v-1.800M12 6.500V4.500" /></Icon>;
export const FlatCapIcon = (p: IconProps) => <Icon {...p}><path d="M3.500 14c.2-4.500 4-7 9-7 4.500 0 8 2.300 8 7" /><path d="M20.500 14c-.2 2-4 3.500-8 3.500-2.500 0-5-.8-6-2" /><path d="M3.500 14c3.500-.8 11.500-.8 17 0" /></Icon>;
export const HeadbandIcon = (p: IconProps) => <Icon {...p}><path d="M4 12c0-5 3.500-8 8-8s8 3 8 8" /><path d="M3.500 12c4.500-2.500 12.500-2.500 17 0v3.500c-4.500-2.500-12.500-2.500-17 0Z" /><path d="M20.500 15l1 4M19 14.500 19 18.500" /></Icon>;
export const SunHatIcon = (p: IconProps) => <Icon {...p}><ellipse cx="12" cy="15.500" rx="10" ry="3" /><path d="M6.500 14C6.800 9 9 6.500 12 6.500S17.200 9 17.500 14" /><path d="M6.700 11.800c3 1 7.600 1 10.600 0" /></Icon>;
export const ScarfIcon = (p: IconProps) => <Icon {...p}><path d="M4 6c4 3.500 12 3.500 16 0v4c-4 3.500-12 3.500-16 0Z" /><path d="M13.500 12.500V21h4l-.5-9.500M13.500 17h3.800" /></Icon>;
export const BandanaIcon = (p: IconProps) => <Icon {...p}><path d="M3 7c5 2.500 13 2.500 18 0L12 21Z" /><circle cx="12" cy="12.500" r=".7" /><circle cx="9" cy="10.500" r=".5" /><circle cx="15" cy="10.500" r=".5" /></Icon>;
export const ChainIcon = (p: IconProps) => <Icon {...p}><path d="M4 4c1 7 4.500 10.500 8 11 3.500-.5 7-4 8-11" strokeDasharray="2 1.700" /><circle cx="12" cy="18" r="2.700" /></Icon>;
export const LanyardIcon = (p: IconProps) => <Icon {...p}><path d="M5 3l7 9 7-9" /><rect x="8" y="12" width="8" height="9.500" rx="1" /><path d="M10.500 15h3M10 18h4" /></Icon>;
export const BeadsIcon = (p: IconProps) => <Icon {...p}>{[[4, 6], [5.500, 11], [8.500, 15.500], [12, 17.500], [15.500, 15.500], [18.500, 11], [20, 6]].map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="1.700" />)}</Icon>;
export const HeartShadesIcon = (p: IconProps) => <Icon {...p}><path d="M7 18.500C4.500 16.500 2 14.500 2 12c0-1.800 1.300-3 2.700-3 1 0 1.800.5 2.300 1.300C7.500 9.500 8.300 9 9.300 9 10.700 9 12 10.200 11.500 12c-.5 2.500-2 4.500-4.500 6.500Z" /><path d="M17 18.500c-2.500-2-4-4-4.500-6.500C12 10.200 13.300 9 14.700 9c1 0 1.800.5 2.300 1.300.5-.8 1.300-1.300 2.300-1.300C20.700 9 22 10.200 22 12c0 2.500-2.500 4.500-5 6.500Z" /></Icon>;
export const AviatorsIcon = (p: IconProps) => <Icon {...p}><path d="M3 9h7.500c.3 4-1 7.500-4 7.500S2.500 13 3 9Z" /><path d="M21 9h-7.500c-.3 4 1 7.500 4 7.500S21.500 13 21 9Z" /><path d="M10.500 10.500c1-.7 2-.7 3 0M10 8c1.300-.8 2.700-.8 4 0" /></Icon>;
export const CatEyeIcon = (p: IconProps) => <Icon {...p}><path d="M2 8c3 2 6 2.500 8.500 2.500.3 3.500-1.500 6-4 6S2 13 2 8Z" /><path d="M22 8c-3 2-6 2.500-8.500 2.500-.3 3.500 1.500 6 4 6S22 13 22 8Z" /><path d="M10.500 11.500h3" /></Icon>;
export const TiedGlassesIcon = (p: IconProps) => <Icon {...p}><rect x="2.500" y="9" width="8" height="6.500" rx="2" fill="currentColor" fillOpacity=".3" /><rect x="13.500" y="9" width="8" height="6.500" rx="2" fill="currentColor" fillOpacity=".3" /><path d="M10.500 11h3" /></Icon>;

/** Sunglasses: Lucide's glasses with dark lenses. */
export const SunglassesIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="6" cy="15" r="4" fill="currentColor" fillOpacity=".55" />
    <circle cx="18" cy="15" r="4" fill="currentColor" fillOpacity=".55" />
    <path d="M14 15a2 2 0 0 0-4 0" />
    <path d="M2.5 13 5 7c.7-1.3 1.4-2 3-2" />
    <path d="M21.5 13 19 7c-.7-1.3-1.5-2-3-2" />
  </Icon>
);

/** Round lenses with a spiral of stardust inside. */
export const StardustLensesIcon = (p: IconProps) => <Icon {...p}><circle cx="7" cy="13" r="4" /><circle cx="17" cy="13" r="4" /><path d="M11 12c.7-.7 1.300-.7 2 0" /><path d="M5.800 13.500c.4 1 1.800 1.100 2.300.1.500-1-.4-2-1.400-1.700" /><path d="M15.800 13.500c.4 1 1.800 1.100 2.300.1.500-1-.4-2-1.400-1.700" /><path d="M19.500 5.500v2M18.500 6.500h2" /></Icon>;
/** Planets on their orbits round a small sun. */
export const PlanetaryHaloIcon = (p: IconProps) => <Icon {...p}><ellipse cx="12" cy="12" rx="10" ry="4" /><ellipse cx="12" cy="12" rx="5.500" ry="2.200" /><circle cx="12" cy="12" r="1.300" fill="currentColor" /><circle cx="21" cy="10.500" r="1.400" /><circle cx="7" cy="13.700" r="1" /></Icon>;
/** A crescent collar with a constellation and a zodiac wheel. */
export const ZodiacCollarIcon = (p: IconProps) => <Icon {...p}><path d="M3 7c2 7 6 10 9 10s7-3 9-10c-3 4-6 5.500-9 5.500S6 11 3 7Z" /><circle cx="12" cy="19.500" r="2" /><path d="M6.500 10.500l2 1.300 2-.4" /><circle cx="6.500" cy="10.500" r=".4" fill="currentColor" /><circle cx="10.500" cy="11.400" r=".4" fill="currentColor" /></Icon>;
/** A spired crown with a galaxy at its brow. */
export const GalacticCrownIcon = (p: IconProps) => <Icon {...p}><path d="M3 18 2 9l4 4 3-7 3 4 3-4 3 7 4-4-1 9Z" /><path d="M3 18c3 1 15 1 18 0" /><circle cx="12" cy="3.500" r="1.500" /><ellipse cx="12" cy="3.500" rx="3.500" ry="1.200" /></Icon>;
/** Cardboard eclipse viewers with dark filter lenses. */
export const EclipseShadesIcon = (p: IconProps) => <Icon {...p}><path d="M2 8h20v8h-8c-.5-2-1.200-3-2-3s-1.500 1-2 3H2Z" /><rect x="4" y="9.500" width="6" height="4" rx="1" fill="currentColor" /><rect x="14" y="9.500" width="6" height="4" rx="1" fill="currentColor" /><path d="M5 6.500h1M9 6.500h1M14 6.500h1M18 6.500h1" /></Icon>;
/** Shooting stars streaming the same way. */
export const MeteorShowerIcon = (p: IconProps) => <Icon {...p}><path d="M3 3l7 7M9 2l8 8M2 10l6 6" /><circle cx="11" cy="11" r="1.200" fill="currentColor" /><circle cx="18" cy="11" r="1.200" fill="currentColor" /><circle cx="9" cy="17" r="1.200" fill="currentColor" /><path d="M19 18v2.500M17.750 19.250h2.500" /></Icon>;
/** A half-mask with snakes rising from its brow. */
export const GorgonMaskIcon = (p: IconProps) => <Icon {...p}><path d="M2.500 12c0-2 4-3.500 9.500-3.500S21.500 10 21.500 12c0 3-3 4.500-5.500 4.500-1.500 0-2.500-1.500-4-1.500s-2.500 1.500-4 1.500c-2.500 0-5.500-1.500-5.500-4.500Z" /><ellipse cx="8" cy="12" rx="2" ry="1.500" /><ellipse cx="16" cy="12" rx="2" ry="1.500" /><path d="M6 8.500c-1-2 1-3 0-5M12 8.500c-1-2 1-3 0-5.500M18 8.500c1-2-1-3 0-5" /></Icon>;
/** A crenellated crown with wings and a globe in a crescent. */
export const JamshidCrownIcon = (p: IconProps) => <Icon {...p}><path d="M6 19v-5h2v-2h2v2h4v-2h2v2h2v5Z" /><path d="M6 19h12" /><path d="M6 15 2 9.500l4 2M18 15l4-5.500-4 2" /><circle cx="12" cy="6" r="2" /><path d="M9.500 6.500c.5 2 1.500 2.800 2.500 2.800s2-.8 2.500-2.800" /></Icon>;
/** A glowing thread wound round and round. */
export const AriadneThreadIcon = (p: IconProps) => <Icon {...p}><path d="M3 9c3 4 15 4 18 0M3 13c3 4 15 4 18 0M3 17c3 4 15 4 18 0" /><path d="M21 9c-2-2.500-6-3-9-3M3 13c1-1.500 2.500-2.300 4.500-2.700" opacity=".5" /><path d="M18.500 4.500v2M17.500 5.500h2" /></Icon>;
/** A domed helm with a boar on its crest. */
export const BoarHelmIcon = (p: IconProps) => <Icon {...p}><path d="M4 19c0-5 3.500-8.500 8-8.500s8 3.500 8 8.500Z" /><path d="M12 10.500V19M4 16.500h16" /><path d="M8 8.500c0-2 2-3 4-3s3.500.8 4.500 2l1.500.5-1.500 1h-8.500" /><path d="M9 8.500v2M15 8.500v2" /></Icon>;
/** A sash across the body with a pentangle badge and a knot. */
export const GreenGirdleIcon = (p: IconProps) => <Icon {...p}><path d="M20 4 4 16M21 7 7 18" /><circle cx="12" cy="11.500" r="3" /><path d="M12 9.300l1.200 3.500-3-2.200h3.600l-3 2.200Z" /><path d="M5 17l-1.500 4.500M6.500 18l.5 4" /></Icon>;
/** A shaft of light falling, with a halo and a ring at its foot. */
export const FarrIcon = (p: IconProps) => <Icon {...p}><path d="M9 2 6 18M15 2l3 16" /><circle cx="12" cy="8" r="3" /><ellipse cx="12" cy="19.500" rx="7" ry="2" /><path d="M12 13v2M10 14h4" /></Icon>;
/** A curling cloud with a staff lying across it. */
export const SomersaultCloudIcon = (p: IconProps) => <Icon {...p}><path d="M5 16.500c-2 0-3-1.500-2.500-3S5 11.500 6 12c.5-2 3-3 5-2 1-1.500 4-1.500 5 .5 2-.5 4 .5 4 2.500s-1.500 3.500-3.500 3.500Z" /><path d="M2.500 15c-1-.5-1.500-2-.5-2.800.8-.6 2 0 1.800 1" /><path d="M20 16.500c1.500.3 3 0 3.500-1" /><path d="M3 9.500 21 7" strokeWidth="2.200" /><path d="M3 8.500v2M21 6v2" /></Icon>;
/** A knotted wooden club. */
export const ClubIcon = (p: IconProps) => <Icon {...p}><path d="M5 20.500 13 9c1-2.500 3.500-5.500 5.500-5s2.500 3.500-.5 6.500l-11 12Z" /><path d="M6.500 18.500l1.500 1.300M8 16.500l1.500 1.300" /><circle cx="16" cy="7" r=".8" fill="currentColor" /><circle cx="14.500" cy="10.500" r=".7" fill="currentColor" /></Icon>;
/** A gladiator's face mask: pointed brow, eye openings, nose guard and cheek bars. */
export const GladiatorMaskIcon = (p: IconProps) => <Icon {...p}><path d="M12 2.500 19 5l1.500 5-1.500 3-1 8h-2.500l-.5-6.500-1.500-1h-3L9 14.500 8.500 21H6l-1-8-1.500-3L5 5Z" /><path d="M6 9h4.500v3H7ZM18 9h-4.500v3H17Z" /><path d="M12 7v7.500" /></Icon>;
/** A wreath of laurel, open at the front. */
export const LaurelWreathIcon = (p: IconProps) => <Icon {...p}><path d="M10 20C5 18 3 13 4.500 8M14 20c5-2 7-7 5.500-12" /><path d="M4.500 15.500l-2 .5M5 12l-2-.5M6.500 9 5 7.500M7.500 17.500 6 19M19.500 15.500l2 .5M19 12l2-.5M17.500 9 19 7.500M16.500 17.500 18 19" /><path d="M10 20l2 1.500 2-1.500" /></Icon>;
/** Straps set with round medals. */
export const PhaleraeIcon = (p: IconProps) => <Icon {...p}><path d="M3 6c3 3 15 3 18 0M3 13c3 3 15 3 18 0M7 7.500v6.500M17 7.500v6.500" /><circle cx="7" cy="9" r="2.200" /><circle cx="12" cy="10" r="2.400" /><circle cx="17" cy="9" r="2.200" /><circle cx="9.500" cy="16.500" r="2" /><circle cx="14.500" cy="16.500" r="2" /></Icon>;
/** A cloak flowing from a round brooch. */
export const CloakIcon = (p: IconProps) => <Icon {...p}><path d="M5 4c4 2 10 2 14 0l2 15c-2 1.500-4 0-6 1.500S11 19 9 20.500 5 19 3 19.500Z" /><circle cx="17.500" cy="5" r="2" fill="currentColor" fillOpacity=".3" /><path d="M8 7.500 7 18M12 8l.5 10M16 7.500l1.500 10" opacity=".5" /></Icon>;
/** A Roman helmet with a crest fanned from side to side. */
export const CenturionHelmIcon = (p: IconProps) => <Icon {...p}><path d="M5 16a7 7 0 0 1 14 0Z" /><path d="M4 16h16M7 16l-.5 5 2.500-1.500L9 16M17 16l.5 5-2.500-1.500L15 16" /><path d="M5.500 10.500C5 6 8 2.500 12 2.500S19 6 18.500 10.500" strokeWidth="2.400" /><path d="M8 9.500C8 7 10 5.500 12 5.500S16 7 16 9.500" /></Icon>;
/** Petals drifting down. */
export const TriumphIcon = (p: IconProps) => <Icon {...p}><path d="M6 4c2 0 3 2 2 4-2 0-3-2-2-4ZM16 7c2 0 3 2 2 4-2 0-3-2-2-4ZM9 14c2 0 3 2 2 4-2 0-3-2-2-4Z" /><path d="M14 16h2v2h-2ZM4 12h1.500v1.500H4ZM19 3h1.500v1.500H19Z" fill="currentColor" /></Icon>;
/** A thunderbolt in a globe, lightning reaching to the glass. */
export const ThunderboltIcon = (p: IconProps) => <Icon {...p}><circle cx="12" cy="12" r="9.500" /><path d="M8 12h8M8 12l-2-1.500M8 12l-2 1.500M16 12l2-1.500M16 12l2 1.500" strokeWidth="2" /><path d="M12 11 10.500 7.500 12.500 6 11 2.500M13 13l1 3-1.500 1.500 1 4" /></Icon>;
/** A legion's eagle on its standard, with a banner. */
export const EagleStandardIcon = (p: IconProps) => <Icon {...p}><path d="M12 9v13" /><path d="M8 3c1 2 2.500 2.500 4 2.500S15 5 16 3M12 5.500V2.500" /><path d="M8.500 10h7v5l-3.500 1.500L8.500 15Z" /><circle cx="12" cy="7.500" r="1.300" /></Icon>;
/** Round goggles with liquid in the lenses. */
export const LabGogglesIcon = (p: IconProps) => <Icon {...p}><circle cx="7" cy="12" r="4.500" /><circle cx="17" cy="12" r="4.500" /><path d="M11.500 11.500h1M2.500 12 1 11M21.500 12 23 11" /><path d="M3 13.500c1.500-1 6.500-1 8 0M13 13.500c1.500-1 6.500-1 8 0" /><circle cx="6" cy="14.500" r=".6" fill="currentColor" /><circle cx="18" cy="14.800" r=".6" fill="currentColor" /></Icon>;
/** A mortarboard with its tassel. */
export const MortarboardIcon = (p: IconProps) => <Icon {...p}><path d="M2 9l10-4 10 4-10 4Z" /><path d="M6 11v4c2 2 10 2 12 0v-4" /><path d="M20 10v6" /><path d="M19 16h2l-.5 3h-1Z" fill="currentColor" /></Icon>;
/** A copper collar with coils, an arc between them. */
export const TeslaCollarIcon = (p: IconProps) => <Icon {...p}><path d="M3 13c3 5 15 5 18 0" /><path d="M6 15v-4M12 17v-4M18 15v-4" /><circle cx="6" cy="10" r="1.200" /><circle cx="12" cy="12" r="1.200" /><circle cx="18" cy="10" r="1.200" /><path d="M7 9.500l2-1.500 .5 2 1.500-1" /></Icon>;
/** A bubbling round-bottomed flask, its cork popping. */
export const FlaskIcon = (p: IconProps) => <Icon {...p}><path d="M10 7v4.500a6 6 0 1 0 4 0V7" /><path d="M9 7h6M11 3.500h2v2h-2Z" /><path d="M6.500 16h11" opacity=".6" /><circle cx="11" cy="18" r=".8" fill="currentColor" /><circle cx="13.500" cy="16.800" r=".6" fill="currentColor" /></Icon>;
/** A chain hung with little vials. */
export const CurieVialsIcon = (p: IconProps) => <Icon {...p}><path d="M3 5c3 4 15 4 18 0" /><path d="M6.500 7.500v7a1.500 1.500 0 0 0 3 0v-6.500M14.500 8v6.500a1.500 1.500 0 0 0 3 0v-7" /><path d="M6.500 11.500h3M14.500 11.500h3" /></Icon>;
/** Formulas floating. */
export const EquationsIcon = (p: IconProps) => <Icon {...p}><path d="M3 7h3M4.500 5.500v3M8 7h3M15 5l2 4 2-4M4 15c1-2 2-2 3 0s2 2 3 0M14 14h6M14 17h6M17 12.500v6" /></Icon>;
/** A double helix. */
export const HelixIcon = (p: IconProps) => <Icon {...p}><path d="M8 2c0 5 8 5 8 10s-8 5-8 10" /><path d="M16 2c0 5-8 5-8 10s8 5 8 10" /><path d="M9 5h6M10 9h4M10 15h4M9 19h6" /></Icon>;
/** An apple with a leaf. */
export const AppleIcon = (p: IconProps) => <Icon {...p}><path d="M12 7c-2-1.500-6-1-6.500 3S7 20 9.500 20.500c1.500.3 1.500-.5 2.500-.5s1 .8 2.500.5C17 20 19 14 18.500 10S14 5.500 12 7Z" /><path d="M12 7c0-2 1-3.500 2-4M13 5c1.500-1.500 3.500-1 4-.5-1 1.500-3 1.500-4 .5" /></Icon>;
/** Flip-down night-vision goggles. */
export const NightVisionIcon = (p: IconProps) => <Icon {...p}><path d="M3 6c4-2 14-2 18 0M12 5.500v3" /><rect x="5" y="8.500" width="14" height="2.500" rx="1" /><circle cx="8" cy="15" r="3.500" /><circle cx="16" cy="15" r="3.500" /><circle cx="8" cy="15" r="1.200" fill="currentColor" /><circle cx="16" cy="15" r="1.200" fill="currentColor" /></Icon>;
/** A stack of gold bars. */
export const GoldBarsIcon = (p: IconProps) => <Icon {...p}><path d="M3 20l1.500-4h6l1.500 4ZM12 20l1.500-4h6l1.500 4ZM7.500 15l1.500-4h6l1.500 4Z" /><path d="M10 13.500h4" opacity=".6" /><path d="M18 6l1-2 1 2-2 1 2 1-1 2-1-2-2-1Z" fill="currentColor" /></Icon>;
/** A grinning mask with a curled moustache. */
export const HeistMaskIcon = (p: IconProps) => <Icon {...p}><path d="M12 3c-5 0-7.500 3-7.500 8 0 6 3.500 10 7.500 10s7.500-4 7.500-10c0-5-2.500-8-7.500-8Z" /><ellipse cx="9" cy="10" rx="1.800" ry="1.300" /><ellipse cx="15" cy="10" rx="1.800" ry="1.300" /><path d="M8.500 15.500c1 1.500 6 1.500 7 0" /><path d="M12 13.500c-1.500-.8-3.500-.5-4.500 1-.8 1.200-2 .5-1.500-.5M12 13.500c1.500-.8 3.500-.5 4.500 1 .8 1.200 2 .5 1.500-.5" /></Icon>;
/** A jumpsuit collar with its hood behind. */
export const HoodIcon = (p: IconProps) => <Icon {...p}><path d="M5 9c0-4 3-6 7-6s7 2 7 6" /><path d="M3 12c3 3 15 3 18 0l-1 4c-3 2-13 2-16 0Z" /><path d="M12 15v6M11 17h2" /></Icon>;
/** A bandolier full of banknote bundles. */
export const BandolierIcon = (p: IconProps) => <Icon {...p}><path d="M4 3l16 18" strokeWidth="3" opacity=".5" /><rect x="6" y="5" width="3" height="5" rx=".500" transform="rotate(-42 7.500 7.500)" /><rect x="10" y="9.500" width="3" height="5" rx=".500" transform="rotate(-42 11.500 12)" /><rect x="14" y="14" width="3" height="5" rx=".500" transform="rotate(-42 15.500 16.500)" /></Icon>;
/** Coins circling, with a "$" sparkle. */
export const MoneyGlowIcon = (p: IconProps) => <Icon {...p}><ellipse cx="12" cy="13" rx="9" ry="3.500" opacity=".5" /><circle cx="4" cy="12" r="1.800" /><circle cx="19.500" cy="11.500" r="1.800" /><circle cx="12" cy="16.500" r="1.800" /><path d="M12 4v7M14 5.500c-.5-.8-1.200-1-2-1-1.200 0-2 .6-2 1.500 0 2 4 1 4 3 0 .9-.8 1.500-2 1.500-.9 0-1.700-.3-2.200-1" /></Icon>;
/** Banknotes whirling. */
export const CashStormIcon = (p: IconProps) => <Icon {...p}><rect x="3" y="5" width="9" height="5" rx=".800" transform="rotate(-12 7.500 7.500)" /><rect x="11" y="12" width="9" height="5" rx=".800" transform="rotate(15 15.500 14.500)" /><path d="M5 18c2 2 6 2 8 0M18 6c-2-2-5-2-7-1" /><circle cx="7" cy="14" r="1.500" /></Icon>;
/** A money sack. */
export const LootBagIcon = (p: IconProps) => <Icon {...p}><path d="M9 6c-4 3-6 7-5 10s4 5 8 5 7-2 8-5-1-7-5-10" /><path d="M9 6h6M10 3.500l2 2.500 2-2.500" /><path d="M13.500 11c-.5-1-3-1-3 .5s3 1 3 2.500-2.500 1.500-3 .5M12 9.500v7" /></Icon>;
/** The Eye of Horus. */
export const EyeOfHorusIcon = (p: IconProps) => <Icon {...p}><path d="M3 10c3-3.500 12-3.500 15 0-3 3-12 3-15 0Z" /><circle cx="10.500" cy="10" r="2" fill="currentColor" /><path d="M18 10h3M5 6.500c4-2 9-2 13 0M10 13v6M13 12.500c1 3 4 4 5 2s-1-2.500-2-1.500" /></Icon>;
/** The jackal head of Anubis. */
export const AnubisIcon = (p: IconProps) => <Icon {...p}><path d="M7 11L5 2l5 6M17 11l2-9-5 6" /><path d="M7 11c0-3 2.500-4 5-4s5 1 5 4c0 2-1 3-2 4l-3 6-3-6c-1-1-2-2-2-4Z" /><circle cx="10" cy="11" r=".8" fill="currentColor" /><circle cx="14" cy="11" r=".8" fill="currentColor" /></Icon>;
/** The pharaoh's striped headcloth. */
export const NemesIcon = (p: IconProps) => <Icon {...p}><path d="M5 21l1-9c0-5 2.500-8 6-8s6 3 6 8l1 9" /><path d="M8 12c0 3 1.500 5 4 5s4-2 4-5" /><path d="M6 15h2M16 15h2M5.500 18h2.500M16 18h2.500M7 8h10" /><path d="M12 4v-2" /></Icon>;
/** A scarab holding up the sun. */
export const ScarabCrownIcon = (p: IconProps) => <Icon {...p}><circle cx="12" cy="4.500" r="2.500" /><path d="M12 9c-3 0-4.500 2.500-4.500 6s2 6 4.500 6 4.500-2.500 4.500-6S15 9 12 9ZM12 11v10M7.500 13l-4-1M16.500 13l4-1M7.500 17l-4 2M16.500 17l4 2M9 9.500l1-2.500M15 9.500l-1-2.500" /></Icon>;
/** The crook and flail, crossed. */
export const CrookFlailIcon = (p: IconProps) => <Icon {...p}><path d="M6 21L17 6c1-1.500 3-1 3 .5s-1 2-2 1.500" /><path d="M18 21L7 6M7 6l-3-1M7 6l-1.500-3M7 6l-3.500 1.500" /></Icon>;
/** Hieroglyphs, glowing. */
export const HieroglyphsIcon = (p: IconProps) => <Icon {...p}><ellipse cx="6" cy="5.500" rx="2" ry="2.500" /><path d="M6 8v6M3.500 10h5M14 4c4 1 5 4 3 6M13 10c2 0 4 1 5 4M3 19l2-1.500 2 1.500 2-1.500 2 1.500M15 21c0-4 1-7 3-9" /></Icon>;
/** Sand swirling round a buried pyramid. */
export const DesertSandsIcon = (p: IconProps) => <Icon {...p}><circle cx="12" cy="12" r="9" /><path d="M8 16l4-6 4 6M4 16c3-1.500 5 1 8 0s5-1.500 8 0" /><path d="M6 8c3-2 7-2 10-1M8 11c2-1 4-1 6 0" opacity=".6" /></Icon>;
/** A painted sarcophagus. */
export const SarcophagusIcon = (p: IconProps) => <Icon {...p}><path d="M12 2c-3 0-4.500 2-4.500 4.500 0 1.500-1.500 2.500-1.500 4.500L8 22h8l2-11c0-2-1.500-3-1.500-4.500C16.500 4 15 2 12 2Z" /><path d="M10 6.500h4M9 11c2 1.500 4 1.500 6 0M10 15l4 3M14 15l-4 3" /></Icon>;
/** Star-shaped party glasses. */
export const PartyGlassesIcon = (p: IconProps) => <Icon {...p}><path d="M7 7l1.200 2.500 2.800.4-2 2 .5 2.800L7 13.400l-2.500 1.300.5-2.800-2-2 2.800-.4ZM17 7l1.200 2.500 2.800.4-2 2 .5 2.800-2.500-1.300-2.500 1.300.5-2.800-2-2 2.800-.4Z" /><path d="M10.500 11h3" /></Icon>;
/** A cone party hat with a pom-pom. */
export const PartyHatIcon = (p: IconProps) => <Icon {...p}><path d="M12 4L6 20h12Z" /><circle cx="12" cy="3" r="1.500" fill="currentColor" /><path d="M8.500 13l5-3M7.500 17l8-5" /></Icon>;
/** Balloons on a string. */
export const BalloonsIcon = (p: IconProps) => <Icon {...p}><ellipse cx="8" cy="8" rx="3.500" ry="4.500" /><ellipse cx="16" cy="7" rx="3.500" ry="4.500" /><path d="M8 12.500c0 3 2 4 4 8M16 11.500c0 3-2 5-4 9" /></Icon>;
/** Confetti falling. */
export const ConfettiIcon = (p: IconProps) => <Icon {...p}><path d="M5 4l2 1M12 3l-1 2M18 5l-2 1M6 11l2-1M15 10l1 2M9 15l2 1M18 15l-2 1M5 19l2-1M13 20l-1-2" /><path d="M10 8c1 1 2 0 3 1" /></Icon>;
/** A disco ball, with sparkles. */
export const DiscoBallIcon = (p: IconProps) => <Icon {...p}><path d="M12 2v4" /><circle cx="12" cy="13" r="7" /><path d="M5.500 11h13M5.500 15h13M12 6c-2.500 2-2.500 12 0 14M12 6c2.500 2 2.500 12 0 14" /><path d="M20 4l.700 1.300L22 6l-1.300.700L20 8l-.700-1.300L18 6l1.300-.700Z" fill="currentColor" /></Icon>;
/** A birthday cake with one candle. */
export const BirthdayCakeIcon = (p: IconProps) => <Icon {...p}><path d="M5 20v-7h14v7M3 20h18M5 15c2 1.500 3.500 1.500 5 0s3.500-1.500 5 0 2.500 1.500 4 0" /><path d="M12 13V9M12 7c-1-1 0-2.500 0-3 0 .5 1 2 0 3Z" /></Icon>;
