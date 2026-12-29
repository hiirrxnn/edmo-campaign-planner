export function Brand({ className = "" }: { className?: string }) {
  return (
    <p className={`font-display leading-tight font-semibold ${className}`}>
      <span className="block text-sm opacity-80">EDMO 360</span>
      <span className="block text-lg">Campaign Planner</span>
    </p>
  );
}
