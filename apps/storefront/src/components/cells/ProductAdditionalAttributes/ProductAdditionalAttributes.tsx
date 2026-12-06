/** A product attribute as returned on `product.attributes` by the store API. */
export type ProductAttribute = {
  id: string;
  name: string;
  rank?: number | null;
  values?: { id: string; name: string }[] | null;
};

/** Product attributes as a specification table: label on the left, value on the right. */
export const ProductAdditionalAttributes = ({ attributes }: { attributes: ProductAttribute[] }) => {
  const rows = (attributes ?? [])
    .filter((attribute) => attribute?.name && attribute.values?.length)
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));

  if (!rows.length) return null;

  return (
    <section
      aria-label="Specifications"
      data-testid="product-additional-attributes-section"
    >
      <h2 className="label-caps mb-2 text-secondary">Specifications</h2>
      <dl className="divide-y border-y">
        {rows.map((attribute) => (
          <div
            key={attribute.id}
            className="flex items-baseline justify-between gap-6 py-3"
            data-testid={`product-attribute-${attribute.name.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <dt className="label-md text-primary">{attribute.name}</dt>
            <dd className="text-md text-right text-secondary">
              {attribute.values!.map(({ name }) => name).join(', ')}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
