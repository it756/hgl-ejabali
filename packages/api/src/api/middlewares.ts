import { defineMiddlewares } from "@medusajs/medusa";

import { storeProductWinnersMiddlewares } from "./store/product-winners/middlewares";
import { storeWishlistMiddlewares } from "./store/wishlist/middlewares";
import { applyGroupAttributeFilters } from "./utils/group-filter/middleware";
import { rateLimit } from "./utils/rate-limit/middleware";
import { stableListOrder } from "./utils/stable-order/middleware";

export default defineMiddlewares({
  routes: [
    { matcher: "/store*", middlewares: [rateLimit] },
    { matcher: "/auth/customer*", middlewares: [rateLimit] },
    {
      matcher: "/store/products",
      method: ["GET"],
      middlewares: [applyGroupAttributeFilters, stableListOrder],
    },
    ...storeProductWinnersMiddlewares,
    ...storeWishlistMiddlewares,
  ],
});
