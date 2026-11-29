import * as React from 'react';
import { db } from '@/lib/db';
import { globalAttributes, globalAttributeValues } from '@/lib/db/schema/catalog/variants';
import { eq, inArray } from 'drizzle-orm';
import { safeQuery } from '@/lib/db/safe-query';
import { AttributesClient } from './attributes-client';

export default async function AdminAttributesPage() {
  const dbAttributes = await safeQuery(
    () =>
      db
        .select()
        .from(globalAttributes)
        .where(eq(globalAttributes.status, 'active'))
        .orderBy(globalAttributes.sortOrder),
    'admin_global_attributes'
  );

  const attributeIds = dbAttributes.map((a) => a.id);
  const allValues =
    attributeIds.length > 0
      ? await safeQuery(
          () =>
            db
              .select()
              .from(globalAttributeValues)
              .where(inArray(globalAttributeValues.attributeId, attributeIds))
              .orderBy(globalAttributeValues.sortOrder),
          'admin_global_attribute_values'
        )
      : [];

  const valuesByAttrId = new Map<string, typeof allValues>();
  for (const val of allValues) {
    const list = valuesByAttrId.get(val.attributeId) || [];
    list.push(val);
    valuesByAttrId.set(val.attributeId, list);
  }

  const attributes = dbAttributes.map((attr) => ({
    ...attr,
    values: valuesByAttrId.get(attr.id) || [],
  }));

  return (
    <div className="flex flex-col gap-6">
      <AttributesClient initialAttributes={attributes} />
    </div>
  );
}
