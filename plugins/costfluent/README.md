# @costfluent/backstage-plugin

The Costfluent card for Backstage: a catalog entity's cloud cost of the last 30 days and its change,
a daily chart, the AI models whose cost moved most, the owning team, unit cost and the latest note,
with a link into Costfluent. It reads from the
[`@costfluent/backstage-plugin-backend`](https://www.npmjs.com/package/@costfluent/backstage-plugin-backend)
plugin, which holds the token.

```sh
yarn --cwd packages/app add @costfluent/backstage-plugin
```

In an app on the new frontend system, add the plugin and the card shows on every entity with a
Costfluent annotation:

```js
// packages/app/src/App.tsx
import costfluentPlugin from '@costfluent/backstage-plugin/alpha';

export default createApp({ features: [costfluentPlugin] });
```

In an app on the legacy frontend system, place the card on the entity page:

```tsx
// packages/app/src/components/catalog/EntityPage.tsx
import {
  EntityCostfluentCard,
  isCostfluentAvailable,
} from '@costfluent/backstage-plugin';

<EntitySwitch>
  <EntitySwitch.Case if={isCostfluentAvailable}>
    <Grid item md={6}>
      <EntityCostfluentCard />
    </Grid>
  </EntitySwitch.Case>
</EntitySwitch>;
```

The guide is at https://docs.costfluent.com/developers/backstage.
