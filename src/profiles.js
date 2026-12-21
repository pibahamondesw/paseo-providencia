const registryKey = 'providencia.profiles.v1'
const practiceKey = 'providencia.practice.v1'
const firstProfile = { id: 'principal', name: 'Jugador 1' }

export function profileStore(storage = globalThis.localStorage) {
  function read() {
    try {
      const saved = JSON.parse(storage.getItem(registryKey))
      if (saved?.list?.length) return saved
    } catch {}
    return { active: firstProfile.id, list: [firstProfile] }
  }
  function write(registry) {
    try {
      storage.setItem(registryKey, JSON.stringify(registry))
    } catch {}
  }
  const storageKey = (id = read().active) => (id === firstProfile.id ? practiceKey : practiceKey + ':' + id)
  return {
    storageKey,
    get active() {
      return read().active
    },
    get list() {
      return read().list
    },
    create(name) {
      const registry = read()
      const id = 'p' + Date.now().toString(36)
      registry.list.push({ id, name: name.trim().slice(0, 24) || 'Jugador ' + (registry.list.length + 1) })
      registry.active = id
      write(registry)
      return id
    },
    choose(id) {
      const registry = read()
      if (!registry.list.some((p) => p.id === id)) return
      registry.active = id
      write(registry)
    },
    rename(id, name) {
      const registry = read()
      const profile = registry.list.find((p) => p.id === id)
      if (!profile || !name.trim()) return
      profile.name = name.trim().slice(0, 24)
      write(registry)
    },
    remove(id) {
      const registry = read()
      if (registry.list.length < 2) return
      registry.list = registry.list.filter((p) => p.id !== id)
      if (registry.active === id) registry.active = registry.list[0].id
      write(registry)
      try {
        storage.removeItem(storageKey(id))
      } catch {}
    },
  }
}
