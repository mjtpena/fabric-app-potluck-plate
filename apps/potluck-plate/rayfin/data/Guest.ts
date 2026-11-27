import { entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.guestSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.guestSub),
  exclude: ['guestSub', 'potluckId'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.guestSub) })
export class Guest {
  @uuid()
  id!: string;

  @uuid()
  potluckId!: string;

  @text({ max: 120 })
  guestSub!: string;

  @text({ min: 1, max: 100 })
  name!: string;

  @text({ max: 120 })
  diet!: string;

  @int()
  partySize!: number;

  @set('yes', 'maybe', 'no')
  coming!: 'yes' | 'maybe' | 'no';
}
