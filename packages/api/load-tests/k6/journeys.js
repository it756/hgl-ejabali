// Shopper journeys against the store API, with the same requests the storefront
// sends. Each simulated shopper does one action, then waits 3 to 5 seconds.
//
// Run through ../run-load-test.mjs, which supplies the environment below.
import http from "k6/http"
import { check, sleep } from "k6"
import exec from "k6/execution"
import { Counter } from "k6/metrics"

const BASE_URL = __ENV.BASE_URL || "http://host.docker.internal:9100"
const PUBLISHABLE_KEY = __ENV.PUBLISHABLE_KEY
const COUNTRY = __ENV.COUNTRY || "de"
const PEAK = Number(__ENV.VUS || 150)
const RAMP = __ENV.RAMP || "2m"
const HOLD = __ENV.HOLD || "5m"
const CUSTOMER_COUNT = Number(__ENV.CUSTOMERS || 30)
const CUSTOMER_PASSWORD = "Loadtest-Only-2026!"
// When set, requests carry the shopper address header the storefront sends, so
// rate limits count per simulated shopper instead of per load generator.
const SHOPPER_SECRET = __ENV.SHOPPER_IP_SECRET || ""

// The first two runs used 24, so later runs keep it to stay comparable.
const PAGE_SIZE = Number(__ENV.PAGE_SIZE || 24)
// Product pages need variants, options and prices; grids only what a card shows.
const DETAIL_FIELDS =
  "*variants.calculated_price,+variants.inventory_quantity,*variants.options,*attribute_values,*attribute_values.attribute,*categories"
const CARD_FIELDS = "id,title,handle,thumbnail,created_at,*images"
const OFFER_FIELDS =
  "+seller.logo,+seller.banner,+seller.is_premium,+calculated_price,+inventory_quantity,+product.id,+product.title,+product.handle,+product.thumbnail"
const CART_FIELDS =
  "*items,*region, *items.product, *items.variant, *items.variant.options,*items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name, *items.offer, *items.offer.seller"
const SEARCH_TERMS = ["Northwind", "Halden", "Koru", "Trail", "Summit", "Harbor", "Slides", "Running", "Retro"]
const COLORS = ["Black", "White", "Grey", "Brown", "Blue"]
const SIZES = ["41", "42", "43"]

const READ_ENDPOINTS = [
  "products_default",
  "products_category",
  "products_filtered",
  "products_page",
  "products_search",
  "product_detail",
  "winners",
  "offers_product",
  "ratings",
  "cart_get",
]
const WRITE_ENDPOINTS = [
  "cart_create",
  "cart_add_item",
  "cart_update_item",
  "wishlist_add",
  "wishlist_remove",
  "login",
]

const rateLimited = new Counter("rate_limited")

// A deliberate rate-limit refusal is not a failure of the API.
http.setResponseCallback(http.expectedStatuses({ min: 200, max: 399 }, 429))

// Sub-metrics only appear in the summary when a threshold names them.
const perEndpoint = {}
for (const name of [...READ_ENDPOINTS, ...WRITE_ENDPOINTS]) {
  perEndpoint[`http_req_duration{name:${name}}`] = ["p(95)>=0"]
  perEndpoint[`http_req_failed{name:${name}}`] = ["rate>=0"]
}

export const options = {
  setupTimeout: "10m",
  scenarios: {
    shoppers: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: RAMP, target: PEAK },
        { duration: HOLD, target: PEAK },
        { duration: "20s", target: 0 },
      ],
      gracefulRampDown: "20s",
    },
  },
  thresholds: {
    "http_req_duration{kind:read}": ["p(95)<500"],
    "http_req_duration{kind:write}": ["p(95)<1500"],
    http_req_failed: ["rate<0.01"],
    ...perEndpoint,
  },
  summaryTrendStats: ["med", "p(95)", "p(99)", "max", "count"],
}

const encodeQuery = (params) =>
  Object.entries(params)
    .flatMap(([key, value]) => {
      if (value === undefined || value === null) {
        return []
      }
      if (Array.isArray(value)) {
        return value.map((item) => `${encodeURIComponent(`${key}[]`)}=${encodeURIComponent(item)}`)
      }
      return [`${encodeURIComponent(key)}=${encodeURIComponent(value)}`]
    })
    .join("&")

const pick = (items) => items[Math.floor(Math.random() * items.length)]

const kindOf = (name) => (WRITE_ENDPOINTS.includes(name) ? "write" : "read")

const baseHeaders = (token) => {
  const headers = {
    "x-publishable-api-key": PUBLISHABLE_KEY,
    "Content-Type": "application/json",
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  if (SHOPPER_SECRET) {
    let vu = 0
    try {
      vu = exec.vu.idInTest || 0
    } catch {
      // setup() runs outside a shopper
    }
    headers["x-storefront-secret"] = SHOPPER_SECRET
    headers["x-shopper-ip"] = `10.${(vu >> 16) & 255}.${(vu >> 8) & 255}.${vu & 255}`
  }
  return headers
}

const request = (method, name, path, body, token) => {
  const response = http.request(
    method,
    `${BASE_URL}${path}`,
    body === undefined ? null : JSON.stringify(body),
    { headers: baseHeaders(token), tags: { name, kind: kindOf(name) } }
  )
  if (response.status === 429) {
    rateLimited.add(1)
  }
  check(response, { [`${name} ok`]: (r) => (r.status >= 200 && r.status < 400) || r.status === 429 })
  return response
}

const json = (response, path) => {
  try {
    return response.json(path)
  } catch {
    return undefined
  }
}

export function setup() {
  if (!PUBLISHABLE_KEY) {
    throw new Error("PUBLISHABLE_KEY is required")
  }
  const headers = { headers: baseHeaders() }

  const regions = http.get(`${BASE_URL}/store/regions?fields=id,*countries`, headers).json("regions")
  const region = regions.find((r) => (r.countries || []).some((c) => c.iso_2 === COUNTRY))
  if (!region) {
    throw new Error(`No region contains country ${COUNTRY}`)
  }

  const categories = http
    .get(`${BASE_URL}/store/product-categories?limit=200&fields=id,parent_category_id`, headers)
    .json("product_categories")
  const departments = categories
    .filter((category) => !category.parent_category_id)
    .map((parent) => [
      parent.id,
      ...categories.filter((c) => c.parent_category_id === parent.id).map((c) => c.id),
    ])

  const first = http.get(`${BASE_URL}/store/products?limit=1&fields=id`, headers).json()
  const total = first.count || 0
  const products = []
  const pages = Math.min(6, Math.ceil(total / 100))
  for (let page = 0; page < pages; page++) {
    const offset = Math.floor((total / pages) * page)
    const batch = http
      .get(`${BASE_URL}/store/products?limit=100&offset=${offset}&fields=id,handle`, headers)
      .json("products")
    products.push(...batch.map((product) => ({ id: product.id, handle: product.handle })))
  }

  // Shoppers add offers that are in stock; an out-of-stock add is refused by design.
  const offers = []
  for (let page = 0; page < 3; page++) {
    const batch = http
      .get(
        `${BASE_URL}/store/offers?limit=200&offset=${page * 997}&fields=id,%2Binventory_quantity`,
        headers
      )
      .json("offers")
    offers.push(
      ...(batch || []).filter((offer) => offer.inventory_quantity > 0).map((offer) => offer.id)
    )
  }

  const customers = []
  for (let n = 1; n <= CUSTOMER_COUNT; n++) {
    const email = `loadtest-${n}@example.com`
    // A second run finds the test customers already registered; that refusal is expected.
    const registered = http.post(
      `${BASE_URL}/auth/customer/emailpass/register`,
      JSON.stringify({ email, password: CUSTOMER_PASSWORD }),
      { ...headers, responseCallback: http.expectedStatuses({ min: 200, max: 499 }) }
    )
    if (registered.status === 200) {
      http.post(
        `${BASE_URL}/store/customers`,
        JSON.stringify({ email, first_name: "Load", last_name: `Test ${n}` }),
        { headers: baseHeaders(registered.json("token")) }
      )
    }
    customers.push(email)
  }

  if (!products.length || !offers.length) {
    throw new Error("The catalogue is empty; seed it before running the load test")
  }

  return { regionId: region.id, total, departments, products, offers, customers }
}

// Per-shopper state: each virtual user has its own copy of these.
let cartId = null
let lineItemId = null
let lineItemQuantity = 1
let token = null

const cardData = (data, response) => {
  const ids = json(response, "products.#.id") || []
  if (!ids.length) {
    return
  }
  // The storefront builds a grid from one ratings request and one winners request.
  request("GET", "ratings", `/store/product-ratings?${encodeQuery({ product_id: ids })}`)
  request(
    "GET",
    "winners",
    `/store/product-winners?${encodeQuery({
      product_id: ids,
      region_id: data.regionId,
      country_code: COUNTRY,
    })}`
  )
}

const listing = (data, name, extra) => {
  const response = request(
    "GET",
    name,
    `/store/products?${encodeQuery({
      fields: CARD_FIELDS,
      limit: PAGE_SIZE,
      offset: 0,
      order: "-created_at",
      ...extra,
    })}`
  )
  cardData(data, response)
}

const actions = {
  listingDefault: (data) => listing(data, "products_default", {}),
  listingCategory: (data) =>
    listing(data, "products_category", { category_id: pick(data.departments) }),
  listingFiltered: (data) =>
    listing(data, "products_filtered", {
      category_id: pick(data.departments),
      "attributes[color]": pick(COLORS),
      ...(Math.random() < 0.5 ? { "attributes[size]": pick(SIZES) } : {}),
    }),
  listingPage: (data) => {
    const lastPage = Math.max(1, Math.floor(data.total / PAGE_SIZE) - 1)
    const page = 1 + Math.floor(Math.random() * Math.min(lastPage, 20))
    listing(data, "products_page", { offset: page * PAGE_SIZE })
  },
  search: (data) => listing(data, "products_search", { q: pick(SEARCH_TERMS) }),
  productPage: (data) => {
    const product = pick(data.products)
    request(
      "GET",
      "product_detail",
      `/store/products?${encodeQuery({
        fields: DETAIL_FIELDS,
        region_id: data.regionId,
        handle: [product.handle],
        limit: 1,
      })}`
    )
    request(
      "GET",
      "offers_product",
      `/store/offers?${encodeQuery({
        product_id: product.id,
        region_id: data.regionId,
        country_code: COUNTRY,
        fields: OFFER_FIELDS,
      })}`
    )
    request("GET", "ratings", `/store/product-ratings?${encodeQuery({ product_id: [product.id] })}`)
  },
  cartAdd: (data) => {
    if (!cartId) {
      const created = request("POST", "cart_create", "/store/carts", { region_id: data.regionId }, token)
      cartId = json(created, "cart.id") || null
      if (!cartId) {
        return
      }
    }
    const offerId = pick(data.offers)
    const added = request(
      "POST",
      "cart_add_item",
      `/store/carts/${cartId}/line-items`,
      { offer_id: offerId, quantity: 1 },
      token
    )
    const cart = request("GET", "cart_get", `/store/carts/${cartId}?${encodeQuery({ fields: CART_FIELDS })}`, undefined, token)
    if (added.status === 200) {
      const items = json(cart, "cart.items") || []
      const line = items.find((item) => item.metadata && item.metadata.offer_id === offerId)
      if (line) {
        lineItemId = line.id
        lineItemQuantity = line.quantity
      }
      // Keep carts small, as real carts are: start a new one after a few items.
      if (items.length >= 4) {
        cartId = null
        lineItemId = null
      }
    }
  },
  cartUpdate: (data) => {
    if (!cartId || !lineItemId) {
      actions.cartAdd(data)
      return
    }
    lineItemQuantity = lineItemQuantity >= 3 ? 1 : lineItemQuantity + 1
    request(
      "POST",
      "cart_update_item",
      `/store/carts/${cartId}/line-items/${lineItemId}`,
      { quantity: lineItemQuantity },
      token
    )
    request("GET", "cart_get", `/store/carts/${cartId}?${encodeQuery({ fields: CART_FIELDS })}`, undefined, token)
  },
  login: (data) => {
    const email = data.customers[(exec.vu.idInTest || 0) % data.customers.length]
    const response = request("POST", "login", "/auth/customer/emailpass", {
      email,
      password: CUSTOMER_PASSWORD,
    })
    token = json(response, "token") || token
  },
  wishlist: (data) => {
    if (!token) {
      actions.login(data)
      if (!token) {
        return
      }
    }
    const product = pick(data.products)
    request("POST", "wishlist_add", "/store/wishlist", { reference: "product", reference_id: product.id }, token)
    sleep(1)
    request("DELETE", "wishlist_remove", `/store/wishlist/product/${product.id}`, undefined, token)
  },
}

// About four reads to one write.
const MIX = [
  ["listingDefault", 14],
  ["listingCategory", 14],
  ["listingFiltered", 12],
  ["listingPage", 8],
  ["search", 8],
  ["productPage", 24],
  ["cartAdd", 10],
  ["cartUpdate", 4],
  ["wishlist", 4],
  ["login", 2],
]
const MIX_TOTAL = MIX.reduce((sum, [, weight]) => sum + weight, 0)

export default function (data) {
  let roll = Math.random() * MIX_TOTAL
  for (const [name, weight] of MIX) {
    roll -= weight
    if (roll < 0) {
      actions[name](data)
      break
    }
  }
  sleep(3 + Math.random() * 2)
}

export function handleSummary(data) {
  return { "/results/summary.json": JSON.stringify(data) }
}
