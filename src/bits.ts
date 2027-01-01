/** Grava números com só os bits de que cada um precisa. */
export interface BitWriter {
  put(value: number, width: number): void
  bytes(): Uint8Array
}

export interface BitReader {
  take(width: number): number
}

/** Como gravar e ler um valor. `context` é o que os dois lados já sabem nesse ponto. */
export interface Codec<Value, Context = unknown> {
  write(out: BitWriter, value: Value, context: Context): void
  read(input: BitReader, context: Context): Value
}

export const bitWriter = (): BitWriter => {
  const bytes: number[] = []
  let used = 0
  return {
    put: (value, width) => {
      if (!Number.isInteger(value) || value < 0 || value >= 2 ** width)
        throw new RangeError(`${value} não cabe em ${width} bits`)
      for (let bit = width - 1; bit >= 0; bit--) {
        if (used % 8 === 0) bytes.push(0)
        const last = bytes.length - 1
        bytes[last] = (bytes[last] ?? 0) | (((value >> bit) & 1) << (7 - (used % 8)))
        used++
      }
    },
    bytes: () => Uint8Array.from(bytes),
  }
}

export const bitReader = (bytes: Uint8Array): BitReader => {
  let used = 0
  return {
    take: (width) => {
      let value = 0
      for (let bit = 0; bit < width; bit++) {
        const byte = bytes[used >> 3]
        if (byte === undefined) throw new RangeError('Os dados acabaram antes da hora')
        value = value * 2 + ((byte >> (7 - (used % 8))) & 1)
        used++
      }
      return value
    },
  }
}

/** Um inteiro a partir de `min`. */
export const integer = (width: number, min = 0): Codec<number> => ({
  write: (out, value) => out.put(value - min, width),
  read: (input) => input.take(width) + min,
})

/** Um valor de uma lista fixa. Acrescente só no fim: o que se grava é a posição. */
export const oneOf = <const Value>(
  values: readonly Value[],
  width = Math.ceil(Math.log2(values.length)),
): Codec<Value> => ({
  write: (out, value) => out.put(values.indexOf(value), width),
  read: (input) => {
    const index = input.take(width)
    if (index >= values.length) throw new RangeError(`Não existe o valor ${index}`)
    return values[index] as Value
  },
})

/** Uma lista precedida do tamanho. */
export const listOf = <Value, Context>(
  item: Codec<Value, Context>,
  width: number,
): Codec<readonly Value[], Context> => ({
  write: (out, values, context) => {
    out.put(values.length, width)
    for (const value of values) item.write(out, value, context)
  },
  read: (input, context) =>
    Array.from({ length: input.take(width) }, () => item.read(input, context)),
})

type Fields<Value, Context> = {
  readonly [Key in keyof Value]: Codec<Value[Key], Context>
}

/** Os campos, na ordem em que foram escritos aqui. */
export const fieldsOf = <Value extends object, Context = unknown>(
  fields: Fields<Value, Context>,
): Codec<Value, Context> => {
  const entries = Object.entries(fields) as [keyof Value, Codec<unknown, Context>][]
  return {
    write: (out, value, context) => {
      for (const [key, codec] of entries) codec.write(out, value[key], context)
    },
    read: (input, context) =>
      Object.fromEntries(
        entries.map(([key, codec]) => [key, codec.read(input, context)]),
      ) as Value,
  }
}

type FieldsByType<Event extends { readonly type: string }, Context> = {
  readonly [Type in Event['type']]: Fields<
    Omit<Extract<Event, { type: Type }>, 'type'>,
    Context
  >
}

/** Fatos de vários tipos. Tipo novo vai no fim: o que se grava é a posição dele. */
export const eventsOf = <Event extends { readonly type: string }, Context>(
  width: number,
  fields: FieldsByType<Event, Context>,
): Codec<Event, Context> => {
  const types = Object.keys(fields) as Event['type'][]
  const type = oneOf(types, width)
  const bodies = new Map(
    types.map((name) => [name, fieldsOf<object, Context>(fields[name])]),
  )
  return {
    write: (out, event, context) => {
      type.write(out, event.type, context)
      bodies.get(event.type)?.write(out, event, context)
    },
    read: (input, context) => {
      const name = type.read(input, context)
      return { type: name, ...bodies.get(name)?.read(input, context) } as Event
    },
  }
}
