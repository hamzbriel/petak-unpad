import brandLogo from '../assets/brand/logo-petak.png';

type BrandLogoProps = {
  className: string;
  alt: string;
};

export function BrandLogo({ className, alt }: BrandLogoProps) {
  return <img className={className} src={brandLogo} alt={alt} />;
}
