import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getGameBySlug } from "@/lib/gamesCatalog";
import GameArena from "@/components/GameArena";

export const dynamic = "force-dynamic";

export default async function PlayGamePage({ params }) {
  const { slug } = await params;
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect(`/login?callbackUrl=/games/${slug}`);
  }

  const game = getGameBySlug(slug);
  if (!game) {
    notFound();
  }

  return <GameArena game={game} />;
}
