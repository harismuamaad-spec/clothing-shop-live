export const CATEGORIES = ['Shirts', 'Trousers', 'Kurtas', 'Jackets', 'T-Shirts', 'Jeans', 'Hoodies', 'Other'];
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'];


export const CHANNELS = [['store', 'In-store'], ['online', 'Online store']];
export const channelName = (channel) => (channel === 'online' ? 'Online store' : 'In-store');
