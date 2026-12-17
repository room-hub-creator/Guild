export function UrsuCrest({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M20 3L6 8.5V19.5C6 28.1 12 34.9 20 37.5C28 34.9 34 28.1 34 19.5V8.5L20 3Z"
        fill="#0B3B6F"
        stroke="#C5962C"
        strokeWidth="1.75"
      />
      <path
        d="M12.5 14.5C15 13.5 17.5 13.7 20 15C22.5 13.7 25 13.5 27.5 14.5V25C25 24 22.5 24.2 20 25.5C17.5 24.2 15 24 12.5 25V14.5Z"
        fill="#FFFFFF"
        fillOpacity="0.95"
      />
      <path d="M20 15V25.5" stroke="#0B3B6F" strokeWidth="1.5" />
      <circle cx="20" cy="10.2" r="2.2" fill="#C5962C" />
    </svg>
  );
}
