import type { Project } from './types'

/** A made-up shop. The `.example` domain is reserved, so none of these addresses can belong to anyone. */
export const exampleProject: Project = {
  services: [
    { id: 'web', name: 'shop-web', type: 'fe', address: 'https://shop.example' },
    { id: 'order', name: 'order-api', type: 'be', address: 'https://order.shop.example' },
    { id: 'stock', name: 'stock-api', type: 'be', address: 'https://stock.shop.example' },
    { id: 'payment', name: 'payment-api', type: 'be', address: 'https://payment.shop.example' },
    { id: 'queue', name: 'order-queue', type: 'queue', address: 'queue://order.created' },
    { id: 'notif', name: 'notif-worker', type: 'be', address: 'https://notif.shop.example' },
  ],
  flows: [
    {
      id: 'checkout',
      name: 'Checkout',
      hits: [
        { id: 'checkout-1', from: 'web', to: 'order', endpoint: 'POST /orders' },
        { id: 'checkout-2', from: 'order', to: 'stock', endpoint: 'POST /reserve' },
        { id: 'checkout-3', from: 'order', to: 'payment', endpoint: 'POST /charge' },
        { id: 'checkout-4', from: 'order', to: 'queue', endpoint: 'publish' },
        { id: 'checkout-5', from: 'queue', to: 'notif', endpoint: 'consume' },
      ],
    },
    {
      id: 'view-orders',
      name: 'View orders',
      hits: [{ id: 'view-orders-1', from: 'web', to: 'order', endpoint: 'GET /orders' }],
    },
    {
      id: 'browse-items',
      name: 'Browse items',
      hits: [{ id: 'browse-items-1', from: 'web', to: 'stock', endpoint: 'GET /items' }],
    },
  ],
}

/** The first thing the page suggests taking down: it breaks one flow and leaves two alone. */
export const exampleTargetId = 'payment'
