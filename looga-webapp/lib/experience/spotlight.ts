// A candidate can only originate from an approved public editorial feed.
// No such feed is currently available. Keep this boundary independent of the CMS.
export type EditorialCandidate = {
  title:string; href:string; image:string; published:boolean;
  startsAt:string; endsAt:string;
};
export function spotlight<T>(event:T|undefined, candidate?:EditorialCandidate, now=Date.now()){
  if(event)return {kind:'event',event} as const;
  if(!candidate?.published || !candidate.title.trim())return null;
  const {href,image,startsAt,endsAt}=candidate;
  if(![startsAt,endsAt].every(s=>/(Z|[+-]\d\d:\d\d)$/.test(s)))return null;
  if(!(Date.parse(startsAt)<=now && now<Date.parse(endsAt)))return null;
  if(!/^\/(search|events\/[a-zA-Z0-9_-]+)$/.test(href))return null;
  if(!/^\/images\/[a-zA-Z0-9_-]+\.(webp|png|jpe?g)$/.test(image))return null;
  return {kind:'editorial',candidate} as const;
}
