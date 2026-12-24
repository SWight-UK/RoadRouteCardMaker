export const BASIC_DRAFT_KEY = 'road-route-card-draft-v1';
export const BASIC_FORM_FIELDS = ['driver', 'truck', 'route', 'stops', 'date'];
export const BASIC_LEG_FIELDS = ['from', 'to', 'distance', 'direction', 'description'];

export function isValidBasicDraft(card) {
    return card && typeof card === 'object' && card.form &&
        BASIC_FORM_FIELDS.every(field => typeof card.form[field] === 'string') &&
        ['miles', 'kilometres'].includes(card.unit) &&
        Array.isArray(card.legs) && card.legs.length > 0 &&
        card.legs.every(leg => leg && BASIC_LEG_FIELDS.every(field => typeof leg[field] === 'string'));
}
