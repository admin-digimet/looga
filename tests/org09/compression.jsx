export default async function compress(file) {
  return new File([file],'synthetic.webp',{type:'image/webp'})
}
