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
