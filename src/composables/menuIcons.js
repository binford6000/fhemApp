// Splits a dynamic list from FHEM into its items. Separators are ',' '|' or a line break,
// '|' wins over ',' and the line break wins over both (same rule as for the menu items).
export function splitItems(list) {
    let divider

    if(list === null || list === undefined) return []

    for(const el of [',', '|', '\n']) if(String(list).includes(el)) divider = el

    return (divider ? String(list).split(divider) : [String(list)]).map((item) => item.trim()).filter((item) => item !== '')
}

// Finds the icon definition of a menu item (element menu, property icons).
//
// value: raw value of the menu item (before '_' is replaced by a space)
// defs:  icon definitions [{ items, icon, color }], items is a list of item values
//
// returns the first definition whose list contains the value or null
export function findItemIcon(value, defs) {
    const item = String(value ?? '').trim()

    if(!item || !Array.isArray(defs)) return null

    return defs.find((def) => def.icon && splitItems(def.items).includes(item)) || null
}
