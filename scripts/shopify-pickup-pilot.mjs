// Read-only checks for an authorised Shopify test store. This script never creates a cart or order.
import { pathToFileURL } from "node:url";
import { bakeryCalendar } from "../dist/dates/bakery-calendar.js";

const apiVersion = "2026-10";
const bakery = "New Lynn";
const expectedTitle = "Rēwena sourdough";
const slicing = "Toast slice";
const pilotPrice = 13;
const shopPlan = "shop { plan { partnerDevelopment } }";
const mappingQuery = `query PilotMapping($variant: ID!, $location: ID!) {
  ${shopPlan}
  location(id: $location) { id name isActive fulfillsOnlineOrders }
  productVariant(id: $variant) {
    id title price availableForSale
    product { title status }
    inventoryItem {
      tracked
      inventoryLevel(locationId: $location) { quantities(names: ["available"]) { quantity } }
    }
  }
}`;
const storefrontQuery = `query PilotAvailability($variant: ID!) {
  node(id: $variant) {
    ... on ProductVariant {
      id title availableForSale
      price { amount currencyCode }
      storeAvailability(first: 50) {
        nodes { available quantityAvailable pickUpTime location { id name } }
      }
    }
  }
}`;
const orderQuery = `query PilotOrder($id: ID!) {
  ${shopPlan}
  order(id: $id) {
    id name test displayFinancialStatus customAttributes { key value }
    totalShippingPriceSet { shopMoney { amount currencyCode } }
    lineItems(first: 2) {
      nodes { id quantity variant { id title } originalUnitPriceSet { shopMoney { amount currencyCode } } }
    }
    fulfillmentOrders(first: 20) {
      nodes {
        assignedLocation { location { id name } }
        deliveryMethod { methodType }
        lineItems(first: 2) { nodes { totalQuantity lineItem { id } } }
      }
    }
  }
}`;

function requireValue(valid, message) {
  if (!valid) throw new Error(message);
}

function required(env, name, pattern) {
  const value = env[name]?.trim();
  requireValue(value && (!pattern || pattern.test(value)), "Set a valid " + name + ".");
  return value;
}

async function queryShopify(fetch, url, tokenHeader, token, query, variables) {
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    signal: globalThis.AbortSignal.timeout(15000),
    headers: { "Content-Type": "application/json", [tokenHeader]: token },
    body: JSON.stringify({ query, variables }),
  });
  requireValue(response.ok, "Shopify API request failed with HTTP " + response.status + ".");
  requireValue(
    response.headers.get("x-shopify-api-version") === apiVersion,
    "Shopify did not serve the pinned API version. Verify the API version and schema before proceeding.",
  );
  const result = await response.json();
  const paths = (result.errors ?? []).map((error) => error.path?.join(".")).filter(Boolean);
  requireValue(
    !result.errors?.length && result.data,
    "Shopify GraphQL request failed. Check token scopes and schema" +
      (paths.length ? " at " + paths.join(", ") + "." : "."),
  );
  return result.data;
}

function requireSandbox(shop) {
  requireValue(
    shop?.plan?.partnerDevelopment === true,
    "The Admin API did not identify the selected store as a Shopify development store.",
  );
}

function requireMoney(money, amount, message) {
  requireValue(money?.currencyCode === "NZD" && Number(money.amount) === amount, message);
}

export async function runPilotCheck(
  mode,
  env = process.env,
  fetch = globalThis.fetch,
  now = new Date(),
) {
  requireValue(mode === "preflight" || mode === "verify-order", "Use preflight or verify-order.");
  const host = required(env, "SHOPIFY_PILOT_STORE", /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i);
  const variant = required(
    env,
    "SHOPIFY_PILOT_VARIANT_ID",
    /^gid:\/\/shopify\/ProductVariant\/\d+$/,
  );
  const location = required(env, "SHOPIFY_PILOT_LOCATION_ID", /^gid:\/\/shopify\/Location\/\d+$/);
  const date = required(env, "SHOPIFY_PILOT_DATE");
  requireValue(bakeryCalendar.validDate(date), "Enter the pickup date as YYYY-MM-DD.");
  const adminToken = required(env, "SHOPIFY_PILOT_ADMIN_TOKEN");
  const adminQuery = (query, variables) =>
    queryShopify(
      fetch,
      `https://${host}/admin/api/${apiVersion}/graphql.json`,
      "X-Shopify-Access-Token",
      adminToken,
      query,
      variables,
    );

  if (mode === "preflight") {
    const issue = bakeryCalendar.pickupIssue(bakery, date, bakeryCalendar.aucklandNow(now));
    requireValue(!issue, issue);
    const data = await adminQuery(mappingQuery, { variant, location });
    requireSandbox(data.shop);
    const store = data.location;
    const loaf = data.productVariant;
    requireValue(
      store?.id === location &&
        store.name === bakery &&
        store.isActive &&
        store.fulfillsOnlineOrders,
      "The mapped location is not an active New Lynn location enabled to fulfil online orders.",
    );
    requireValue(
      loaf?.id === variant && loaf.title === slicing && loaf.product?.title === expectedTitle,
      "The mapped variant does not match Rēwena sourdough · Toast slice.",
    );
    requireValue(
      ["ACTIVE", "UNLISTED"].includes(loaf.product.status) &&
        loaf.availableForSale &&
        Number(loaf.price) === pilotPrice,
      "The mapped variant is unavailable or its price differs from the NZ$13 pilot fixture.",
    );
    const adminAvailable = loaf.inventoryItem?.inventoryLevel?.quantities?.[0]?.quantity;
    requireValue(
      loaf.inventoryItem?.tracked && adminAvailable >= 1,
      "The variant has no tracked available stock at New Lynn.",
    );

    const storefrontToken = required(env, "SHOPIFY_PILOT_STOREFRONT_TOKEN");
    const { node } = await queryShopify(
      fetch,
      `https://${host}/api/${apiVersion}/graphql.json`,
      "Shopify-Storefront-Private-Token",
      storefrontToken,
      storefrontQuery,
      { variant },
    );
    const inventory = node?.storeAvailability?.nodes.find(
      (entry) => entry.location.id === location,
    );
    requireValue(
      node?.id === variant &&
        node.title === slicing &&
        node.availableForSale &&
        inventory?.available &&
        inventory.quantityAvailable >= 1,
      "Storefront cannot sell the mapped variant with on-hand stock at the mapped location.",
    );
    requireMoney(
      node.price,
      pilotPrice,
      "The Storefront price does not match the NZ$13 pilot fixture.",
    );
    return {
      result:
        "Catalogue and inventory verified. Pickup settings, test gateway and checkout still need verification.",
      bakery,
      date,
      adminAvailable,
      onHand: inventory.quantityAvailable,
      estimatedPickup: inventory.pickUpTime,
    };
  }

  await adminQuery(`query PilotSandbox { ${shopPlan} }`, {}).then(({ shop }) =>
    requireSandbox(shop),
  );
  const id = required(env, "SHOPIFY_PILOT_ORDER_ID", /^gid:\/\/shopify\/Order\/\d+$/);
  const { shop, order } = await adminQuery(orderQuery, { id });
  requireSandbox(shop);
  requireValue(order?.id === id && order.test, "No matching Shopify test order was returned.");
  requireValue(
    order.displayFinancialStatus === "PAID",
    "Shopify does not mark the test order as paid.",
  );
  const lines = order.lineItems.nodes;
  const line = lines[0];
  requireValue(
    lines.length === 1 &&
      line.quantity === 1 &&
      line.variant?.id === variant &&
      line.variant.title === slicing,
    "The order does not contain exactly one of the mapped Toast slice variant.",
  );
  requireMoney(
    line.originalUnitPriceSet.shopMoney,
    pilotPrice,
    "The test line price differs from NZ$13.",
  );
  requireMoney(
    order.totalShippingPriceSet.shopMoney,
    0,
    "The test pickup order includes a shipping charge.",
  );
  const attributes = new Map(order.customAttributes.map(({ key, value }) => [key, value]));
  requireValue(
    attributes.get("Pickup bakery") === bakery && attributes.get("Pickup date") === date,
    "Order details lack the expected pickup bakery or collection date.",
  );
  requireValue(
    order.fulfillmentOrders.nodes.some(
      (group) =>
        group.assignedLocation?.location?.id === location &&
        group.assignedLocation.location.name === bakery &&
        group.deliveryMethod?.methodType === "PICK_UP" &&
        group.lineItems.nodes.some(
          (item) => item.lineItem.id === line.id && item.totalQuantity === 1,
        ),
    ),
    "Shopify does not assign the loaf to New Lynn for pickup.",
  );
  return {
    result:
      "Verified this Shopify test order. Staff view and inventory reconciliation still need confirmation.",
    order: order.name,
    bakery,
    date,
    slicing,
    quantity: 1,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(await runPilotCheck(process.argv[2]), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
