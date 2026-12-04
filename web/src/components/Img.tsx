export function Img({ src, className = '' }: { src: string; className?: string }) {
  return <img src={src} alt="" className={className} aria-hidden="true" />;
}
