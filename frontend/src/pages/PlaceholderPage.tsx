import { ActionLink, Badge, Card } from '../components/ui';

type PlaceholderPageProps = {
  title: string;
  description: string;
  status: string;
};

export function PlaceholderPage({
  title,
  description,
  status,
}: PlaceholderPageProps) {
  return (
    <div className="placeholder-page">
      <p className="eyebrow">PetaK Unpad</p>
      <Card className="placeholder-card">
        <Badge>{status}</Badge>
        <h1>{title}</h1>
        <p>{description}</p>
        <ActionLink href="/app" variant="outline">
          Kembali ke beranda
        </ActionLink>
      </Card>
    </div>
  );
}
