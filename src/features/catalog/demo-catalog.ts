import type { CatalogProduct, Category, ProductDetail, ProductAttributes } from "./catalog-data";
import source from "./data/taaga-products.json";

type SourceProduct = typeof source.products[number];
function categorySlug(name:string) {
  return name.toLowerCase().replace(/&/g,"and").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
}

export const demoCategories:Category[]=[...new Set(source.products.map(p=>p.category))]
  .sort((a,b)=>a.localeCompare(b))
  .map(name=>({id:"taaga-category-"+categorySlug(name),name,slug:categorySlug(name)}));

export const taagaSources=new Map(source.products.map(p=>["taaga-"+p.sku.toLowerCase(),p.product_url]));
export const taagaProductCount=source.products.length;

function attributes(product:SourceProduct):ProductAttributes {
  return Object.fromEntries([
    ["Colour",product.colour],["Fabric",product.fabric],["Cut / fit",product.cut_fit],
    ["Collar / neck",product.collar_neck],["Sleeve",product.sleeve],
    ["Length",product.length],["Care",product.care],
  ].filter((entry):entry is [string,string]=>typeof entry[1]==="string"&&entry[1].trim().length>0));
}

const records:ProductDetail[]=source.products.map(product=>{
  const id="taaga-"+product.sku.toLowerCase();
  const sizes=product.sizes.length?product.sizes:["Unspecified"];
  const color=product.colour?.trim()||"Unspecified";
  const variants=sizes.map(size=>({
    id:`${id}-${size.toLowerCase().replace(/[^a-z0-9]+/g,"-")}`,
    product_id:id,
    sku:`TAAGA-${product.sku}-${size.toUpperCase().replace(/[^A-Z0-9]+/g,"-")}`,
    size,color,price_bdt:product.price_bdt,stock:0,stock_confirmed:false,
    created_at:source.collected_at+"T00:00:00.000Z",
  }));
  return {
    id,sku:product.sku,brand:product.brand,source_url:product.product_url,
    attributes:attributes(product),specs_verified:product.specs_verified,
    slug:id,name:product.title,description:product.description,
    created_at:source.collected_at+"T00:00:00.000Z",
    categories:demoCategories.find(c=>c.name===product.category)??null,
    product_images:[{storage_path:product.image_url,alt_text:product.title,sort_order:0}],
    product_reviews:[],model_path:null,product_variants:variants,
  };
});

export const demoProducts=records;
export function demoCatalogProducts():CatalogProduct[]{return records;}
