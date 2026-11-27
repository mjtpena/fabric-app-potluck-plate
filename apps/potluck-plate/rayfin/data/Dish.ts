import { boolean, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.bringerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.bringerSub),
  exclude: ['bringerSub', 'potluckId'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.bringerSub) })
export class Dish {
  @uuid()
  id!: string;

  @uuid()
  potluckId!: string;

  @text({ max: 120 })
  bringerSub!: string;

  @text({ min: 1, max: 100 })
  bringerName!: string;

  @text({ min: 2, max: 80 })
  name!: string;

  @set('starter', 'main', 'side', 'salad', 'bread', 'dessert', 'drink')
  course!: 'starter' | 'main' | 'side' | 'salad' | 'bread' | 'dessert' | 'drink';

  @int()
  servings!: number;

  @text({ max: 120 })
  diets!: string;

  @boolean()
  needsHeat!: boolean;

  @boolean()
  needsFridge!: boolean;

  @set('planned', 'confirmed', 'arrived')
  status!: 'planned' | 'confirmed' | 'arrived';
}
