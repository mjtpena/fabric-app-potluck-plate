import { date, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.hostSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.hostSub),
  exclude: ['hostSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.hostSub) })
export class Potluck {
  @uuid()
  id!: string;

  @text({ min: 3, max: 80 })
  name!: string;

  @date()
  date!: Date;

  @int({ optional: true })
  headcount?: number;

  @text({ max: 120 })
  hostSub!: string;

  @set('open', 'locked')
  status!: 'open' | 'locked';

  @int({ optional: true })
  ovenSlots?: number;

  @int({ optional: true })
  fridgeShelves?: number;
}
