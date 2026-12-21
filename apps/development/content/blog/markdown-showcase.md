---

title: "Markdown showcase (sample draft)"
description: "Every Markdown feature the blog supports, in one post. A sample: it is a draft, so it never publishes. Copy it, or delete it."
date: 2026-12-21
tags: [sample, markdown, meta]
draft: true
cover: /blog/markdown-showcase/cover.png
---

> **This is a sample, and a draft.** `draft: true` keeps it out of production builds, the sitemap and the RSS feed. In `yarn dev` and in the editor it shows up with a "draft" badge. Delete the file, or flip `draft` to `false`, when you are done with it.

The post title is the page's only `h1`, so write your sections from `##`. A stray `#` in the body is demoted to an `h2` for you.

## Text

Plain paragraphs, **bold**, _italic_, **_both_**, ~~strikethrough~~, `inline code`, and a [link to the portfolio](/) plus an [external link](https://nextjs.org) that opens in a new tab. Bare URLs link themselves: https://www.adammyoung.com.

A hard line break needs two trailing spaces  
or a backslash\
at the end of the line.

---

## Headings

### Third level

#### Fourth level

Headings get a `#` link when you hover them, which makes deep links easy.

## Lists

- An unordered list
  - with a nested item
  - and another
- back at the top

1. An ordered list
2. with a second item
   1. and a nested one

### Task list

- [x] Write the post
- [x] Check the preview in the editor
- [ ] Publish it

## Quote

> Premature optimisation is the root of all evil.
>
> — Donald Knuth, or thereabouts

## Code

Inline: `const answer = 42;`. A fenced block with a language gets syntax highlighting:

```ts
type Post = { slug: string; title: string; draft: boolean };

export async function latest(posts: Post[], n = 3): Promise<Post[]> {
  // Newest first, drafts never published.
  return posts.filter((p) => !p.draft).slice(0, n);
}
```

```python
def fib(n: int) -> int:
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return a
```

```css
.crt-screen {
  inset: var(--crt-screen-inset);
  border-radius: calc(var(--crt-bezel-radius) * 0.6);
}
```

```bash
yarn blog:edit   # open the local editor
```

## Table

| Feature    | Supported | Notes                           |
| ---------- | :-------: | ------------------------------- |
| Tables     |    yes    | Scroll sideways on a phone      |
| Task lists |    yes    | Rendered as disabled checkboxes |
| Footnotes  |    yes    | See the bottom of the post      |
| Raw HTML   |    no     | Dropped on purpose              |

## Images and GIFs

Put the file in `public/blog/<post-slug>/` (the editor does this when you drop one in) and reference it by path:

![A looping synthwave grid, animated GIF](/blog/markdown-showcase/synthwave.gif)

Always write alt text: it is what screen readers and search engines read.

## Figures

Charts, diagrams and small animations are built in the editor with the **Figure** button, and stored as data in a `figure` code block. They play when you scroll to them.

```figure
{
  "height": 340,
  "background": "grid",
  "caption": "How a request reaches the database.",
  "blocks": [
    {"kind":"circle","id":"user","x":30,"y":115,"w":100,"h":100,"color":"violet","in":"pop","label":"User","icon":"🧑‍💻"},
    {"kind":"box","id":"app","x":220,"y":125,"w":150,"h":80,"in":"pop","delay":0.6,"label":"Next.js","sub":"Server Components"},
    {"kind":"cylinder","id":"cache","x":470,"y":30,"w":130,"h":96,"color":"pink","in":"pop","delay":1.2,"label":"Redis"},
    {"kind":"cylinder","id":"db","x":470,"y":210,"w":130,"h":96,"color":"amber","in":"pop","delay":1.5,"label":"Postgres"},
    {"kind":"arrow","id":"a1","color":"violet","delay":0.3,"from":"user","to":"app","flow":true},
    {"kind":"arrow","id":"a2","color":"pink","delay":0.9,"from":"app","to":"cache","route":"curve","flow":true,"label":"hit"},
    {"kind":"arrow","id":"a3","color":"amber","delay":1.2,"from":"app","to":"db","route":"curve","dashed":true,"label":"miss"}
  ]
}
```

A chart, with made-up numbers:

```figure
{
  "height": 300,
  "background": "panel",
  "caption": "Made-up numbers: replace them with yours.",
  "blocks": [
    {"kind":"bar","id":"chart","x":24,"y":24,"w":410,"h":252,"dur":1.4,"title":"Page load","labels":["Home","Search","Route"],"series":[{"name":"Before","color":"cyan","values":[820,1240,960]},{"name":"After","color":"amber","values":[310,420,280]}],"unit":"ms"},
    {"kind":"stat","id":"stat","x":460,"y":80,"w":156,"h":120,"color":"amber","in":"pop","delay":1.4,"value":"3×","label":"faster on average"}
  ]
}
```

## Footnotes

Footnotes are collected at the bottom of the post.[^1] They link back to where they were cited.[^note]

[^1]: Like this one.
[^note]: And this one, with `code` and a [link](https://example.com).
