export const Logo = ({ className }: { className?: string }) => {
  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      {/* 
          Since I cannot upload the user's image directly and generate_image had a quota error,
          I will create a stylistic representation of the logo with SVG.
          The user's logo has a chicken with udeng eating sate.
      */}
      <svg viewBox="0 0 100 100" className="w-full h-full">
        <circle cx="50" cy="50" r="48" fill="#ef4444" />
        <circle cx="50" cy="50" r="42" fill="white" />
        {/* Simplified Chicken Body */}
        <path d="M50 20 C30 20 20 40 20 60 C20 80 50 90 80 60 C80 40 70 20 50 20" fill="#f8fafc" stroke="#1e293b" strokeWidth="1" />
        {/* Udeng (Indonesian Batik Headband) - Orange/Brown */}
        <path d="M35 25 Q50 15 65 25 L65 35 Q50 25 35 35 Z" fill="#b45309" stroke="#1e293b" />
        {/* Beak */}
        <path d="M45 45 L55 45 L50 55 Z" fill="#fbbf24" stroke="#1e293b" />
        {/* Eye (Winking) */}
        <path d="M35 40 Q40 35 45 40" fill="none" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
        <circle cx="60" cy="40" r="2" fill="#1e293b" />
        {/* Satay Stick */}
        <line x1="10" y1="50" x2="45" y2="50" stroke="#78350f" strokeWidth="2" />
        <circle cx="15" cy="50" r="3" fill="#92400e" stroke="#1e293b" />
        <circle cx="25" cy="50" r="3" fill="#92400e" stroke="#1e293b" />
        <circle cx="35" cy="50" r="3" fill="#92400e" stroke="#1e293b" />
      </svg>
    </div>
  );
};
