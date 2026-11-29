export interface StoreAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface StoreProfile {
  storeName: string;
  legalBusinessName: string;
  gstin: string;
  contactEmail: string;
  contactPhone: string;
  registeredAddress: StoreAddress;
  warehouseAddress: StoreAddress & {
    facilityName: string;
    pickupContactName?: string;
    pickupContactPhone?: string;
  };
}

export const DEFAULT_STORE_PROFILE: StoreProfile = {
  storeName: 'LEXIDO ATELIER',
  legalBusinessName: 'Lexido Retail Pvt. Ltd.',
  gstin: '36AABCL1234F1Z8',
  contactEmail: 'support@lexido.in',
  contactPhone: '+91 9346823607',
  registeredAddress: {
    line1: 'Atelier Tower, Financial District',
    line2: 'Gachibowli',
    city: 'Hyderabad',
    state: 'Telangana',
    postalCode: '500032',
    country: 'India',
  },
  warehouseAddress: {
    facilityName: 'LEXIDO Logistics Hub',
    line1: 'Plot 42, Logistics Park, Shamshabad',
    line2: 'Near Cargo Terminal',
    city: 'Hyderabad',
    state: 'Telangana',
    postalCode: '500060',
    country: 'India',
    pickupContactName: 'Warehouse Operations',
    pickupContactPhone: '+91 9346823607',
  },
};
