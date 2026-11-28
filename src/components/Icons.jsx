// Logo TrackPulse : une ligne de pouls dans un carré arrondi.
export const Logo = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="#0F172A" />
    <path d="M5 17h5l3-8 5 14 3-6h6" fill="none" stroke="#60A5FA" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
