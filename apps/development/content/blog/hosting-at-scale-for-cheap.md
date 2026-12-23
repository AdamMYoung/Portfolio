---

title: "What a doubled hosting bill taught me"
description: "My side project's hosting bill more than doubled in a month. Here's what was behind it, how I fixed it, and what I learned moving from Vercel to Fly.io."
date: 2026-12-21
tags: [hosting, learnings, trailwise, vercel, cloudflare, fly.io]
draft: false
cover: "/blog/hosting-at-scale-for-cheap/cover.jpg"
---

Over the past 3 years I've built many different side-projects, mainly for myself but with the hope that other people would start to use the tools and services I've built. I never paid much attention to the services I chose, focusing mainly on ease of development and as little friction as possible to go from idea to the thing I can actually show people.

Trailwise ([check it out!](https://trailwise.io)) has been my focus for a while now, and to my surprise it's actually got a growing user base (yay!). It's also had a growing hosting bill (not so yay). I got a bit of a shock when I saw my Vercel usage go past the $20 a month Pro plan within the first week of December, and the bill for the month came to over £40. That's a lot for a side project with a few hundred people using it a day, so I started investigating.

This post is what I found, what I changed, and what I'd do differently next time. I ended up moving the web app from Vercel to Fly.io, but that turned out to be the smaller half of the story.

## The setup

Before changing anything, I wanted to boil down the services I use to what is actually needed, rather than having cost spread across many services that can explode in pricing under my nose. The existing flow looked something like this:

```figure
{
  "width": 960,
  "height": 520,
  "background": "panel",
  "caption": "The old setup: a single map page could touch five different providers.",
  "alt": "TrailWise's old hosting. Walkers use either a browser or the mobile app. The browser finds the site through Cloudflare, used for DNS only with no proxy, and loads the Next.js web app from Vercel. The web app calls the app and elevation APIs on Fly.io, which both cache in Redis on Upstash. The app API stores its data in Postgres, also on Fly.io. The browser loads map overlays straight from the mapping API on Fly.io, which calls the elevation API. The mobile app skips Vercel and calls all three APIs directly. Both load base maps from Mapbox.",
  "blocks": [
    {"kind":"group","id":"clients","x":20,"y":90,"w":150,"h":280,"color":"ink","glyph":"user","label":"Walkers"},
    {"kind":"group","id":"vercel","x":410,"y":140,"w":160,"h":155,"delay":2,"glyph":"cloud","label":"Vercel"},
    {"kind":"group","id":"fly","x":630,"y":70,"w":200,"h":410,"delay":3,"glyph":"cloud","label":"Fly.io"},
    {"kind":"service","id":"user","x":40,"y":135,"w":110,"h":90,"color":"ink","in":"pop","glyph":"browser","label":"Visitor","sub":"browser"},
    {"kind":"service","id":"mobile","x":40,"y":260,"w":110,"h":90,"color":"ink","in":"pop","glyph":"mobile","label":"Mobile app","sub":"Flutter"},
    {"kind":"service","id":"cf","x":230,"y":185,"w":130,"h":90,"color":"pink","in":"pop","delay":1,"glyph":"globe","label":"Cloudflare","sub":"DNS, no proxy"},
    {"kind":"service","id":"mapbox","x":230,"y":400,"w":130,"h":90,"color":"pink","in":"pop","delay":1,"glyph":"pin","label":"Mapbox","sub":"base maps"},
    {"kind":"service","id":"web","x":430,"y":185,"w":120,"h":90,"in":"pop","delay":2,"glyph":"browser","label":"Web app","sub":"Next.js"},
    {"kind":"service","id":"map","x":650,"y":115,"w":160,"h":60,"in":"pop","delay":3,"label":"Mapping","sub":"API"},
    {"kind":"service","id":"elev","x":650,"y":210,"w":160,"h":60,"in":"pop","delay":3,"label":"Elevation","sub":"API"},
    {"kind":"service","id":"app","x":650,"y":305,"w":160,"h":60,"in":"pop","delay":3,"label":"App","sub":"API"},
    {"kind":"service","id":"pg","x":650,"y":400,"w":160,"h":60,"color":"amber","in":"pop","delay":3,"glyph":"database","label":"Postgres","sub":"database"},
    {"kind":"service","id":"redis","x":860,"y":240,"w":90,"h":90,"color":"amber","in":"pop","delay":4,"glyph":"cache","label":"Redis","sub":"Upstash"},
    {"kind":"arrow","id":"a1","color":"dim","delay":0.6,"from":"clients","to":"cf","fromSide":"right","toSide":"left","flow":true},
    {"kind":"arrow","id":"a2","color":"dim","delay":1.6,"from":"cf","to":"web","flow":true},
    {"kind":"arrow","id":"a3","color":"dim","delay":2.6,"from":"web","to":"app","route":"curve","fromSide":"right","toSide":"left","flow":true},
    {"kind":"arrow","id":"a4","color":"dim","delay":2.6,"from":"web","to":"elev","fromSide":"right","toSide":"left","flow":true},
    {"kind":"arrow","id":"a5","color":"dim","delay":3.6,"from":"app","to":"redis","route":"curve","fromSide":"right","toSide":"left","flow":true},
    {"kind":"arrow","id":"a6","color":"dim","delay":3.6,"from":"elev","to":"redis","route":"curve","fromSide":"right","toSide":"left","flow":true},
    {"kind":"arrow","id":"a7","color":"dim","delay":0.6,"from":"clients","to":"mapbox","route":"elbow","fromSide":"bottom","toSide":"left","flow":true},
    {"kind":"arrow","id":"a8","color":"dim","delay":2.6,"from":"clients","to":"fly","route":"elbow","fromSide":"top","toSide":"top","flow":true,"label":"mobile APIs, map overlays"},
    {"kind":"arrow","id":"a9","color":"dim","delay":3.6,"from":"map","to":"elev","fromSide":"bottom","toSide":"top","flow":true},
    {"kind":"arrow","id":"a10","color":"dim","delay":3.6,"from":"app","to":"pg","fromSide":"bottom","toSide":"top","flow":true}
  ]
}
```

That's a lot of moving parts for one person, all added over time to solve one problem or another. The web app on Vercel was the only big piece that didn't already live on Fly.io, and it was also the one with the surprising bill, so that's where I started.

## Reading the bill properly

Most months, Vercel cost me the $20 plan and a few dollars on top, which I was perfectly happy with. September and December were the odd ones out, both coming in at more than double.

```figure
{
  "height": 334,
  "background": "panel",
  "caption": "What Vercel billed each month, in dollars before any VAT. Two of the last six months more than doubled.",
  "alt": "Bar chart of Vercel's monthly bill, by the month the billing cycle ended: July $20.31, August $23.30, September $49.65, October $23.76, November $21.88, December $48.67.",
  "blocks": [
    {"kind":"bar","id":"bill","x":24,"y":24,"w":592,"h":280,"dur":1.4,"title":"Vercel bill per cycle, ending on the 17th","labels":["Jul","Aug","Sep","Oct","Nov","Dec"],"series":[{"name":"Billed","color":"cyan","values":[20.31,23.3,49.65,23.76,21.88,48.67]}],"unit":"$"}
  ]
}
```

I'd assumed it was bandwidth, as that's the thing everyone warns you about. It wasn't even close. Data transfer was $4.20 of December's $48.67, and the biggest line after the plan itself was something called "ISR writes", at $15.44. September was a different story again, with crawlers and bots pushing up requests and function calls.

If you've not looked at your own bill in this much detail, these are the lines that mattered on mine:

| Line on the bill      | What it is                         | It grows when                                 |
| --------------------- | ---------------------------------- | --------------------------------------------- |
| ISR writes            | Saving a rebuilt page              | You have lots of pages, or rebuild them often |
| Function CPU + memory | Running your code                  | Pages are slow, or can't be cached            |
| Origin transfer       | Data between the CDN and your code | Responses are big, or skip the cache          |
| Build minutes         | Building each deploy               | You deploy a lot                              |

**What I learned:** the total only tells you that something changed. Sort the bill by line, and if you can't explain the top one, start there.

## Small numbers multiply

ISR (incremental static regeneration) is how Next.js keeps pages fast. It saves a finished copy of each page, hands that copy to visitors, and rebuilds it in the background once it gets too old.

```figure
{
  "width": 960,
  "height": 420,
  "background": "panel",
  "caption": "How one visit turns into a charge. Saved twice means once as HTML and once as JSON.",
  "alt": "Flow diagram. A visit from a person or a crawler reaches a saved copy of the page. If the copy is still fresh, it is served and nothing is written. If it is older than its limit, the page is rebuilt, which fetches data from the API, and the new HTML and JSON copies are saved. Each save is charged per 8 KB.",
  "blocks": [
    {"kind":"service","id":"visit","x":20,"y":110,"w":170,"h":90,"color":"ink","in":"pop","glyph":"users","label":"A visit","sub":"person or bot"},
    {"kind":"diamond","id":"old","x":260,"y":85,"w":170,"h":140,"in":"pop","delay":1,"label":"Too old?","sub":"past its limit"},
    {"kind":"service","id":"serve","x":255,"y":300,"w":180,"h":90,"color":"green","in":"pop","delay":2,"glyph":"browser","label":"Serve it","sub":"almost free"},
    {"kind":"service","id":"build","x":510,"y":110,"w":170,"h":90,"in":"pop","delay":2,"glyph":"function","label":"Rebuild","sub":"runs the page"},
    {"kind":"service","id":"api","x":510,"y":300,"w":170,"h":90,"in":"pop","delay":3,"label":"API","sub":"fresh data"},
    {"kind":"service","id":"save","x":760,"y":110,"w":180,"h":90,"color":"amber","in":"pop","delay":3,"glyph":"storage","label":"Save it twice","sub":"paid per 8 KB"},
    {"kind":"arrow","id":"i1","color":"dim","delay":0.6,"from":"visit","to":"old","flow":true},
    {"kind":"arrow","id":"i2","color":"dim","delay":1.6,"from":"old","to":"serve","fromSide":"bottom","toSide":"top","flow":true,"label":"no"},
    {"kind":"arrow","id":"i3","color":"dim","delay":1.6,"from":"old","to":"build","flow":true,"label":"yes"},
    {"kind":"arrow","id":"i4","color":"dim","delay":2.6,"from":"build","to":"api","fromSide":"bottom","toSide":"top","flow":true},
    {"kind":"arrow","id":"i5","color":"dim","delay":2.6,"from":"build","to":"save","flow":true}
  ]
}
```

It's a great system, and visitors never have to wait for a rebuild. The catch is that every rebuild gets saved, and every save gets charged for.

Trailwise has around 21,000 summit pages, and I'd set them to rebuild daily. On the 1st of December I launched the site in six languages, which meant six versions of every page, each saved twice (once as HTML and once as JSON). That's around 252,000 files to keep fresh. Each page was also carrying about 85 KB of translated text when it only needed about 12 KB.

People weren't opening all of those pages, but crawlers were, all day long. Every one of those decisions made sense on its own, and together they came to about $19 a week.

```figure
{
  "width": 800,
  "height": 364,
  "background": "panel",
  "caption": "Vercel usage per day at list price, before the plan's credit. The rebuild fix shipped on the 9th of December, a week before the move.",
  "alt": "Stacked bar chart of daily Vercel usage from the 1st to the 14th of December. Page rebuilds peak at $5.56 on the 3rd of December and fall to between $0.46 and $0.76 a day from the 10th of December. Everything else stays between $0.63 and $1.64 a day.",
  "blocks": [
    {"kind":"bar","id":"daily","x":24,"y":24,"w":752,"h":310,"dur":1.6,"title":"Metered usage per day, December","labels":["1","2","3","4","5","6","7","8","9","10","11","12","13","14"],"series":[{"name":"Page rebuilds (ISR writes)","color":"amber","values":[4.01,1.32,5.56,4.79,2.16,1.35,1.53,2.71,2.14,0.76,0.46,0.48,0.69,0.61]},{"name":"Everything else","color":"cyan","values":[1.07,0.63,1.64,1.42,0.95,0.8,0.79,1,1.51,1.44,1.49,0.99,1.44,1.36]}],"unit":"$","stacked":true}
  ]
}
```

The fix went out on the 9th of December, and it was three small changes:

- Rebuild pages weekly instead of daily
- Rebuild a page straight away when I edit it, so nothing goes stale
- Only send the text that a page actually uses

Rebuilds went from $5.56 on the worst day to under a dollar. This saved more money than moving did, and it would have worked wherever the site was hosted.

**What I learned:** do the sum before you launch, not after. Pages × languages × copies × rebuilds a day gets very big, very quickly.

## Moving closer to the API

With the rebuilds under control I could have stopped there, but I still wanted a price I could predict. The APIs and the database were already on Fly.io, so moving the web app next to them made sense. The new setup looks like this:

```figure
{
  "width": 960,
  "height": 640,
  "background": "panel",
  "caption": "The new setup: Cloudflare in front, and the web app next to the APIs it calls.",
  "alt": "TrailWise's new hosting. The browser and the mobile app both go through Cloudflare, which now proxies traffic and caches pages at the edge. Cloudflare passes page requests to the Next.js web app on Fly.io, and API and map tile requests to the APIs, also on Fly.io. The web app calls the app and elevation APIs over Fly's private network and keeps its built pages in its own Redis cache on Upstash. The app and elevation APIs share a second Redis on Upstash. Postgres stays on Fly.io. Base maps still come from Mapbox.",
  "blocks": [
    {"kind":"group","id":"clients","x":20,"y":90,"w":150,"h":280,"color":"ink","glyph":"user","label":"Walkers"},
    {"kind":"group","id":"fly","x":430,"y":70,"w":370,"h":410,"delay":2,"glyph":"cloud","label":"Fly.io"},
    {"kind":"service","id":"user","x":40,"y":135,"w":110,"h":90,"color":"ink","in":"pop","glyph":"browser","label":"Visitor","sub":"browser"},
    {"kind":"service","id":"mobile","x":40,"y":260,"w":110,"h":90,"color":"ink","in":"pop","glyph":"mobile","label":"Mobile app","sub":"Flutter"},
    {"kind":"service","id":"cf","x":240,"y":185,"w":130,"h":90,"color":"pink","in":"pop","delay":1,"glyph":"globe","label":"Cloudflare","sub":"proxy + cache"},
    {"kind":"service","id":"mapbox","x":240,"y":400,"w":130,"h":90,"color":"pink","in":"pop","delay":1,"glyph":"pin","label":"Mapbox","sub":"base maps"},
    {"kind":"service","id":"web","x":450,"y":185,"w":120,"h":90,"in":"pop","delay":2,"glyph":"browser","label":"Web app","sub":"Next.js"},
    {"kind":"service","id":"map","x":620,"y":115,"w":160,"h":60,"in":"pop","delay":2,"label":"Mapping","sub":"API"},
    {"kind":"service","id":"elev","x":620,"y":210,"w":160,"h":60,"in":"pop","delay":2,"label":"Elevation","sub":"API"},
    {"kind":"service","id":"app","x":620,"y":305,"w":160,"h":60,"in":"pop","delay":2,"label":"App","sub":"API"},
    {"kind":"service","id":"pg","x":620,"y":400,"w":160,"h":60,"color":"amber","in":"pop","delay":2,"glyph":"database","label":"Postgres","sub":"database"},
    {"kind":"service","id":"redis","x":845,"y":240,"w":105,"h":90,"color":"amber","in":"pop","delay":3,"glyph":"cache","label":"Redis","sub":"Upstash"},
    {"kind":"service","id":"pages","x":445,"y":520,"w":130,"h":90,"color":"amber","in":"pop","delay":3,"glyph":"cache","label":"Page cache","sub":"Upstash Redis"},
    {"kind":"arrow","id":"a1","color":"dim","delay":0.6,"from":"clients","to":"cf","fromSide":"right","toSide":"left","flow":true},
    {"kind":"arrow","id":"a2","color":"dim","delay":0.6,"from":"clients","to":"mapbox","route":"elbow","fromSide":"bottom","toSide":"left","flow":true},
    {"kind":"arrow","id":"a3","color":"dim","delay":1.6,"from":"cf","to":"web","fromSide":"right","toSide":"left","flow":true},
    {"kind":"arrow","id":"a4","color":"dim","delay":1.6,"from":"cf","to":"fly","route":"elbow","fromSide":"top","toSide":"top","flow":true,"label":"API and tiles"},
    {"kind":"arrow","id":"a5","color":"dim","delay":2.6,"from":"web","to":"app","route":"curve","fromSide":"right","toSide":"left","flow":true},
    {"kind":"arrow","id":"a6","color":"dim","delay":2.6,"from":"web","to":"elev","fromSide":"right","toSide":"left","flow":true},
    {"kind":"arrow","id":"a7","color":"dim","delay":2.6,"from":"web","to":"pages","fromSide":"bottom","toSide":"top","flow":true},
    {"kind":"arrow","id":"a8","color":"dim","delay":2.6,"from":"app","to":"redis","route":"curve","fromSide":"right","toSide":"left","flow":true},
    {"kind":"arrow","id":"a9","color":"dim","delay":2.6,"from":"elev","to":"redis","route":"curve","fromSide":"right","toSide":"left","flow":true},
    {"kind":"arrow","id":"a10","color":"dim","delay":2.6,"from":"map","to":"elev","fromSide":"bottom","toSide":"top","flow":true},
    {"kind":"arrow","id":"a11","color":"dim","delay":2.6,"from":"app","to":"pg","fromSide":"bottom","toSide":"top","flow":true}
  ]
}
```

The web app is now a single machine in London with 2 shared CPUs and 1 GB of memory. Cloudflare went from only looking after the DNS to sitting in front of the site and caching the marketing pages, and built pages are kept in their own Redis so a restart doesn't throw them away. I dropped Vercel's analytics along the way, and Contentful too, as the blog is now just Markdown files in the repo.

The part I'd underrated was how much the web app talks to the API. Those calls used to leave Vercel in Dublin, cross the public internet and go through Cloudflare to reach London. Now they stay on Fly's private network.

```figure
{
  "width": 960,
  "height": 425,
  "background": "panel",
  "caption": "The same call for map points, before and after. It asks for the same thing, over a much shorter trip.",
  "alt": "Two paths. Before: the web app on Vercel in Dublin calls out over the public internet, through Cloudflare, to the app API on Fly.io in London, taking 64 milliseconds at the median. After: the web app and API are both on Fly.io in London and talk over a private network, taking 17 milliseconds.",
  "blocks": [
    {"kind":"group","id":"lon","x":20,"y":240,"w":740,"h":155,"color":"amber","delay":3,"glyph":"cloud","label":"Fly.io, London","sub":"private network"},
    {"kind":"text","id":"h1","x":30,"y":25,"w":300,"h":24,"text":"Before","size":16},
    {"kind":"service","id":"w1","x":20,"y":60,"w":185,"h":90,"in":"pop","glyph":"browser","label":"Web app","sub":"Vercel, Dublin"},
    {"kind":"service","id":"c1","x":300,"y":60,"w":185,"h":90,"color":"pink","in":"pop","delay":1,"glyph":"globe","label":"Cloudflare","sub":"public internet"},
    {"kind":"service","id":"p1","x":575,"y":60,"w":185,"h":90,"in":"pop","delay":2,"label":"App API","sub":"Fly.io, London"},
    {"kind":"stat","id":"n1","x":800,"y":72,"w":130,"h":62,"in":"pop","delay":2.8,"value":"64 ms","label":"median"},
    {"kind":"arrow","id":"j1","color":"dim","delay":0.6,"from":"w1","to":"c1","flow":true},
    {"kind":"arrow","id":"j2","color":"dim","delay":1.6,"from":"c1","to":"p1","flow":true},
    {"kind":"text","id":"h2","x":30,"y":205,"w":300,"h":24,"color":"amber","delay":3,"text":"After","size":16},
    {"kind":"service","id":"w2","x":40,"y":285,"w":160,"h":90,"color":"amber","in":"pop","delay":3,"glyph":"browser","label":"Web app","sub":"Next.js"},
    {"kind":"service","id":"p2","x":580,"y":285,"w":160,"h":90,"color":"amber","in":"pop","delay":4,"label":"App API","sub":"same network"},
    {"kind":"stat","id":"n2","x":800,"y":298,"w":130,"h":62,"color":"amber","in":"pop","delay":4.8,"value":"17 ms","label":"median"},
    {"kind":"arrow","id":"j3","color":"dim","delay":3.6,"from":"w2","to":"p2","flow":true}
  ]
}
```

I moved in small steps, so that if something broke I'd know which change did it. Cloudflare went in front of Vercel first, on the 11th of December. On the 16th I ran the site on Fly alongside Vercel, and then switched over. I also had to replace a few things that Vercel had been quietly doing for me, like working out where a visitor is, getting their real IP address, and limiting the size of uploads.

**What I learned:** keep the things that talk to each other a lot close together. And before you leave a platform, write down everything it does that you never asked it to do.

## The bits that broke

Running it yourself means you get to find out how it breaks, and I found out pretty quickly.

### My own firewall blocked me

On the 12th of December, Cloudflare's bot protection started challenging requests from my own web server to my own API. To a bot filter, a server calling an API looks a lot like a bot, which is fair enough. About 4,300 page loads broke before it was sorted. Moving those calls to the private network means they don't go anywhere near the front door any more.

### One scraper used up the CPU

A few hours after the switch, a scraper started opening the map link on every single summit page.

```figure
{
  "width": 800,
  "height": 344,
  "background": "panel",
  "caption": "The 16th of December, slowest 1 in 20 requests. The scraper reached the map pages at 16:00, and the page limit shipped at 17:43.",
  "alt": "Line chart of 95th percentile server time every half hour on the 16th of December. About 140 to 190 milliseconds from 15:00 to 16:00, a jump to 2,107 at 16:30, 719 at 17:00, 203 at 17:30, then 134, 149, 142 and 103 up to 19:30.",
  "blocks": [
    {"kind":"area","id":"cpu","x":24,"y":24,"w":752,"h":290,"dur":1.6,"title":"95th percentile server time, per half hour","labels":["15:00","15:30","16:00","16:30","17:00","17:30","18:00","18:30","19:00","19:30"],"series":[{"name":"Fly","color":"amber","values":[136,150,192,2107,719,203,134,149,142,103]}],"unit":"ms"}
  ]
}
```

A shared CPU works a bit like a savings account. Quiet time pays credit in, busy time spends it, and when it runs out you get slowed right down. At its worst, slow requests went from 0.17 seconds to 4 seconds.

The confusing part was that the logs blamed Redis for timing out. Redis was fine, and answering in 2 ms. The machine was just too slow to read the reply. Visitors who aren't signed in now have a limit on how many pages they can load a minute, and it's been much calmer since.

### London to London, via Johannesburg

Cloudflare and Fly both have data centres in London, so I expected that hop to be quick. Instead, pages that weren't cached were travelling from one to the other by way of South Africa, taking about 0.45 seconds instead of 0.09. I've raised it with Fly and I'm waiting to hear back.

**What I learned:** when something times out, check the machine that's waiting as well as the thing it's waiting for. And don't assume traffic takes the short way round.

## So, is it cheaper?

Yes, although not down to nothing. My other projects are staying on Vercel, so I'm still paying for the $20 plan. The Fly machine adds about $8.40 a month at list price, plus a little for data transfer and the extra Redis. That's well under what December cost me, but the part I like most is that a bot having a busy week doesn't change the price of the machine.

## And is it faster?

On the server, yes. I compared the slowest 1 in 20 requests from the week before the move with the six days after, and all six types of page I looked at came down.

```figure
{
  "width": 800,
  "height": 364,
  "background": "panel",
  "caption": "Server time for the slowest 1 in 20 requests. Lower is better, and every page type came down.",
  "alt": "Bar chart of 95th percentile server time in milliseconds, Vercel then Fly. Summit pages 182 to 147, trail pages 183 to 104, hill lists 300 to 153, map data 300 to 140, share images 357 to 263, markdown pages 246 to 142.",
  "blocks": [
    {"kind":"bar","id":"p95","x":24,"y":24,"w":752,"h":310,"dur":1.4,"title":"95th percentile server time","labels":["Summits","Trails","Hill lists","Map data","Share images","Markdown"],"series":[{"name":"Vercel, before the move","color":"cyan","values":[182,183,300,300,357,246]},{"name":"Fly, after the move","color":"amber","values":[147,104,153,140,263,142]}],"unit":"ms"}
  ]
}
```

Hill lists and map data now take about half the time. It wasn't a clean sweep though, as a typical trail page actually went from 40 ms to 66 ms, even though the slowest ones improved. I also shipped a round of performance fixes two days after the move, so it doesn't get all of the credit.

In people's browsers, it's too early to say. For three in four visits the main content showed up within 1.8 seconds before the move, and within 2.2 seconds after it, but the second number comes from only 111 page loads. I'll check again once there's more to go on.

## What I'd do next time

I'd still start a new side project on Vercel. Getting from an idea to something I can show people is the hard part, and it's really good at that. If the project grows, then I'd look at moving it.

I would do a few things sooner though:

- Set a spending alert on day one
- Do the multiplication before adding a language, or a new type of page
- Assume that a lot of the traffic isn't people
- Read the bill line by line, even in the months where it looks fine

Moving gave me a price I can predict and problems I can actually see. It also means they're my problems now, and for Trailwise I'm happy with that trade.
