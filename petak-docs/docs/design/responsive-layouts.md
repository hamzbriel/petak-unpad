# Responsive design specification

## Philosophy
Single React codebase; **mobile-first** design follows 402×874 Figma reference. Desktop is not a centered phone emulation; reflow information architecture without changing actions/identity.

## Breakpoints (Tailwind defaults, proposed)
- `<640px` phone, single column, bottom navigation with safe-area padding.
- `640–767px` large phone/small tablet, 1–2 columns as space allows.
- `768–1023px` tablet, two-column content or compact side panels.
- `≥1024px` desktop header/sidebar; facility grid 3 columns, map/list split 60/40, form+summary split 2:1.
- `≥1280px` max container 1280px with 32px gutters; 3–4 card columns if width supports.

## Page adaptations
| Screen | Mobile | Tablet/Desktop |
|---|---|---|
| Home | hero, 3 compact shortcut cards, upcoming events, bottom nav | search/hero + shortcut row + events grid + top navigation |
| Facility browse | filter chips, one-card column | sticky filter sidebar 260px + 2–3/4-column grid |
| Campus map | full-width map, bottom detail sheet | map 65%, facility detail/list 35% |
| Facility detail | image → specs → calendar → sticky CTA | 2-column gallery/details with booking sidebar |
| Calendar | list/day view with facility filter | full week/month FullCalendar, filter sidebar |
| Booking wizard | 3 stacked steps; persistent progress | wider form left, reservation summary right |
| History | vertical status cards | accessible paginated table and filters |
| Ticket | scrollable card, PDF action | centered preview + side actions |
| Admin | summary cards + compact tables | sidebar, metric panels, filters and data tables |

## Accessibility/overflow
No fixed 402px canvas width; no horizontally overflowing forms/tables on phone (admin tables may switch to list cards). Keep controls reachable when keyboard opens; only bottom nav uses fixed positioning. Respect touch safe-area and reduced motion; maintain a logical keyboard focus order.

## Reference viewport checks
320, 375, 390, **402**, 430, 768, 1024, 1280, 1440px. Browser zoom 200% without hidden form actions. Screenshots at 402 vs source node, and at 1280 for intentional adaptation.
