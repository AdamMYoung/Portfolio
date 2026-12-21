import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";
import { PERSON_NAME, SITE_URL } from "../../site";
import { getPost, getPosts } from "../data";

export const alt = "Blog post by Adam Young";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export async function generateStaticParams() {
  return (await getPosts()).map((p) => ({ slug: p.slug }));
}

// The same dark CRT card as the site's, with the post's title on it.
export default async function PostOgImage({ params }: { params: Promise<{ slug: string }> }) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  const fontSize = post.title.length > 70 ? 56 : post.title.length > 40 ? 72 : 88;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: "72px 80px",
        background: "#05010f",
        backgroundImage:
          "radial-gradient(1200px 600px at 80% -10%, rgba(122,92,255,0.35), transparent), radial-gradient(900px 500px at -10% 110%, rgba(255,64,160,0.25), transparent)",
        color: "#f5f2ff",
        fontFamily: "monospace",
      }}
    >
      <div style={{ fontSize: 28, letterSpacing: 8, color: "#9d8bff" }}>BLOG</div>
      <div
        style={{
          display: "flex",
          marginTop: 28,
          fontSize,
          fontWeight: 700,
          lineHeight: 1.1,
          maxHeight: 360,
          overflow: "hidden",
        }}
      >
        {post.title}
      </div>
      <div style={{ display: "flex", marginTop: 24, fontSize: 30, color: "#c9c2ee" }}>
        {post.tags
          .slice(0, 4)
          .map((t) => `#${t}`)
          .join("  ")}
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: "auto",
          fontSize: 26,
          color: "#6f67a6",
        }}
      >
        <span>
          {PERSON_NAME} · {post.date} · {post.readingMinutes} min read
        </span>
        <span>{SITE_URL.replace("https://", "")}</span>
      </div>
    </div>,
    size
  );
}
