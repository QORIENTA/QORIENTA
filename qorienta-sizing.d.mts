/** The three parameter sets supported by the public QORIENTA sizing API. */
export type Variant = 512 | 768 | 1024;

export interface RecordSize {
  /** Byte length of the key before Base64 encoding. */
  publicKeyBytes: number;
  /** Byte length of the serialized example, including the ciphertext. */
  recordBytes: number;
  fits: boolean;
  /** A negative value is the number of bytes over budget, with a minus sign. */
  remainingBytes: number;
}

export interface SizeReport<V extends Variant = Variant> {
  version: string;
  variant: V;
  limit: number;
  standard: {
    specification: string;
    publicKeyBytes: number;
    privateKeyBytes: number;
    ciphertextBytes: number;
    sharedSecretBytes: number;
  };
  raw: RecordSize;
  spki: RecordSize;
}

/** Compare two example JSON records. The limit is an integer in [1, 1000000000]. */
export function measureRecord<V extends Variant>(
  variant: V,
  limit: number,
  options?: { signal?: AbortSignal },
): Promise<SizeReport<V>>;

export type MetadataValue = string | number | boolean | null | readonly MetadataValue[] | Metadata;
export interface Metadata {
  readonly [field: string]: MetadataValue;
}
export interface EnvelopeSize extends RecordSize {
  /** Size of the original record, without additional metadata. */
  baseBytes: number;
}
export interface EnvelopeReport<V extends Variant = Variant> {
  variant: V;
  limit: number;
  /** Extra UTF-8 bytes added to each format, including the separator. */
  addedBytes: number;
  raw: EnvelopeSize;
  spki: EnvelopeSize;
}

/** Local only. Use a plain JSON object of synthetic fields, with no keys or records. */
export function measureEnvelope<V extends Variant>(
  variant: V,
  limit: number,
  metadata?: Metadata,
): EnvelopeReport<V>;
