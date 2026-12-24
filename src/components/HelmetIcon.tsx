interface HelmetIconProps {
  className?: string;
}

export function HelmetIcon({ className = 'w-4 h-4' }: HelmetIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Symmetric front-facing Formula driver helmet shell */}
      <path
        d="M12 3C7.2 3 4.3 6.3 4.3 11.2C4.3 13.4 4.8 15.6 5.6 17.4C6.2 18.8 7.5 20 9.1 20.3L12 20.7L14.9 20.3C16.5 20 17.8 18.8 18.4 17.4C19.2 15.6 19.7 13.4 19.7 11.2C19.7 6.3 16.8 3 12 3Z"
        fill="currentColor"
      />
      {/* Top aero crown crest */}
      <path
        d="M10.4 4.6C11.4 4.3 12.6 4.3 13.6 4.6L13.1 7.2H10.9L10.4 4.6Z"
        fill="#0f172a"
        fillOpacity="0.28"
      />
      {/* Symmetric panoramic visor opening */}
      <path
        d="M6.2 10.2C8.2 9.4 15.8 9.4 17.8 10.2L18.3 13.8C16.1 14.8 7.9 14.8 5.7 13.8L6.2 10.2Z"
        fill="#0b1322"
      />
      {/* Visor horizon tint stripe */}
      <path
        d="M7.1 11.5C9.4 10.9 14.6 10.9 16.9 11.5"
        stroke="#38bdf8"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      {/* Symmetric chin guard intake vent */}
      <path
        d="M9.7 16.9H14.3L13.8 18.4H10.2L9.7 16.9Z"
        fill="#0b1322"
      />
    </svg>
  );
}
