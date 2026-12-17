/**
 * Every change the app can make, written once for both kinds of storage:
 * "local" is the rule applied in the browser; "remote" is the matching database function.
 */
import { addProduct, deleteProduct, recordSale, restockProduct, updateProduct, updateSettings } from './shop.js';

const payload = (i) => ({ name: i.name.trim(), category: i.category, size: i.size, initialStock: Number(i.initialStock), buyingPrice: Number(i.buyingPrice), sellingPrice: Number(i.sellingPrice) });

export const actions = {
  addProduct: (input) => ({ local: (d) => addProduct(d, input), remote: () => ['add_product', { p: payload(input) }] }),
  updateProduct: (id, input) => ({ local: (d) => updateProduct(d, id, input), remote: () => ['update_product', { p_id: id, p: payload(input) }] }),
  restock: (id, quantity) => ({ local: (d) => restockProduct(d, id, quantity), remote: () => ['restock_product', { p_id: id, p_quantity: quantity }] }),
  deleteProduct: (id) => ({ local: (d) => deleteProduct(d, id), remote: () => ['delete_product', { p_id: id }] }),
  recordSale: (productId, quantity, requestId, price, channel = 'store') => ({
    local: (d) => recordSale(d, productId, quantity, requestId, price, channel),
    remote: () => ['record_sale', { p_product_id: productId, p_quantity: quantity, p_request_id: requestId, p_expected_price: price, p_channel: channel }],
  }),
  saveSettings: (settings) => ({ local: (d) => updateSettings(d, settings), remote: () => ['save_settings', { s: settings }] }),
  replaceAll: (next) => ({ local: () => ({ ok: true, data: next, value: undefined }), remote: () => ['replace_shop', { d: next }] }),
};
