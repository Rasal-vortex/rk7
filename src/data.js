export const initialServices = [
  { id:'construction', title:'Construction', eyebrow:'Built to last', description:'Thoughtful planning, skilled craftsmanship and dependable delivery for the places that matter.', image:'https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=1400&q=85', content:'From the first foundation to the finishing details, our team brings care, clarity and quality to every build.', published:true },
  { id:'events', title:'Event Management', eyebrow:'Gather beautifully', description:'Well-planned celebrations and events, brought to life with care from first sketch to final moment.', image:'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1400&q=85', content:'We manage the moving pieces so you can be present for the moments that matter.', published:true },
  { id:'tools', title:'Rent Tools', eyebrow:'The right tool, right on time', description:'Reliable equipment for your next project, with straightforward rental enquiries and local support.', image:'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1400&q=85', content:'Get the equipment you need to move your work forward. Ask our team about the right tool for your job.', published:true }
];
export const initialReviews = [
  {id:1,name:'Fathima K.',service:'Construction',rating:5,review:'The team kept us informed at every step and delivered a home we are proud of.',date:'2026-08-16',status:'Approved'},
  {id:2,name:'Shameer A.',service:'Event Management',rating:5,review:'Every detail felt considered. We could enjoy the day knowing the team had it covered.',date:'2026-09-03',status:'Approved'},
  {id:3,name:'Nihal P.',service:'Rent Tools',rating:5,review:'Straightforward to enquire and the equipment was ready when we needed it.',date:'2026-09-21',status:'Approved'}
];
export const initialEnquiries = [
  {id:1,name:'Arun Prakash',phone:'+91 98765 43210',email:'arun@example.com',service:'Construction',message:'Looking for an estimate for a 2,000 sq ft family home in Manjeri.',date:'2026-11-10',status:'New'},
  {id:2,name:'Nisha Rahman',phone:'+91 98470 11223',email:'nisha@example.com',service:'Event Management',message:'Planning a reception for around 250 guests in February.',date:'2026-11-09',status:'Contacted'},
  {id:3,name:'Muneer K.',phone:'+91 94470 32109',email:'',service:'Rent Tools',message:'Need a concrete mixer for a weekend project.',date:'2026-11-07',status:'In Progress'}
];

const keys={services:initialServices,reviews:initialReviews,enquiries:initialEnquiries};
export function readData(key){try{const saved=localStorage.getItem(`rk7_${key}`);return saved?JSON.parse(saved):keys[key]}catch{return keys[key]}}
export function writeData(key,value){localStorage.setItem(`rk7_${key}`,JSON.stringify(value));return value}
