import { PrismaClient } from '@prisma/client'
import { hash } from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // 1. Create Builder
  const builder = await prisma.builder.create({
    data: {
      name: 'Skyline Developers, Pune',
      gstin: '27AADCS1234F1ZP',
      logo: null,
    },
  })
  console.log('Created builder:', builder.name)

  // 2. Create Agents
  const adminHash = await hash('admin123', 12)
  const agentHash = await hash('agent123', 12)

  const admin = await prisma.agent.create({
    data: {
      name: 'Priya Sharma',
      email: 'admin@skyline.com',
      passwordHash: adminHash,
      phone: '9876543210',
      language: 'hi-IN',
      role: 'BUILDER_ADMIN',
      builderId: builder.id,
    },
  })

  const rahul = await prisma.agent.create({
    data: {
      name: 'Rahul Patil',
      email: 'rahul@skyline.com',
      passwordHash: agentHash,
      phone: '9876543211',
      language: 'hi-IN',
      role: 'AGENT',
      builderId: builder.id,
    },
  })

  const sneha = await prisma.agent.create({
    data: {
      name: 'Sneha Kulkarni',
      email: 'sneha@skyline.com',
      passwordHash: agentHash,
      phone: '9876543212',
      language: 'mr-IN',
      role: 'AGENT',
      builderId: builder.id,
    },
  })

  const amit = await prisma.agent.create({
    data: {
      name: 'Amit Deshmukh',
      email: 'amit@skyline.com',
      passwordHash: agentHash,
      phone: '9876543213',
      language: 'hi-IN',
      role: 'AGENT',
      builderId: builder.id,
    },
  })

  console.log('Created 4 agents (1 admin + 3 agents)')

  // 3. Create Projects with Units
  const project1 = await prisma.project.create({
    data: {
      name: 'Skyline Heights',
      location: 'Wakad, Pune',
      rera: 'P52100012345',
      description: 'Premium residential project in the heart of Wakad with excellent connectivity to Hinjewadi IT Park.',
      amenities: ['Swimming Pool', 'Gym', 'Clubhouse', 'Children Play Area', 'Jogging Track', 'Landscaped Garden'],
      builderId: builder.id,
      units: {
        create: [
          { config: '2BHK', floor: 5, areaSqft: 850, priceMin: 6500000, priceMax: 7500000, status: 'AVAILABLE' },
          { config: '2BHK', floor: 10, areaSqft: 900, priceMin: 7000000, priceMax: 7500000, status: 'AVAILABLE' },
          { config: '3BHK', floor: 8, areaSqft: 1200, priceMin: 8500000, priceMax: 9500000, status: 'AVAILABLE' },
          { config: '3BHK Premium', floor: 15, areaSqft: 1350, priceMin: 9000000, priceMax: 9500000, status: 'HOLD' },
          { config: '2BHK', floor: 3, areaSqft: 850, priceMin: 6500000, priceMax: 7000000, status: 'BOOKED' },
        ],
      },
    },
  })

  const project2 = await prisma.project.create({
    data: {
      name: 'Skyline Serenity',
      location: 'Baner, Pune',
      rera: 'P52100067890',
      description: 'Ultra-luxury residences in Baner with panoramic views and world-class amenities.',
      amenities: ['Infinity Pool', 'Rooftop Lounge', 'Private Theatre', 'Spa', 'Tennis Court', 'Concierge'],
      builderId: builder.id,
      units: {
        create: [
          { config: '3BHK', floor: 12, areaSqft: 1500, priceMin: 9500000, priceMax: 11500000, status: 'AVAILABLE' },
          { config: '3BHK Premium', floor: 20, areaSqft: 1650, priceMin: 10500000, priceMax: 11500000, status: 'AVAILABLE' },
          { config: '4BHK', floor: 25, areaSqft: 2200, priceMin: 13000000, priceMax: 14500000, status: 'AVAILABLE' },
          { config: '4BHK Penthouse', floor: 30, areaSqft: 2800, priceMin: 14000000, priceMax: 14500000, status: 'HOLD' },
        ],
      },
    },
  })

  console.log('Created 2 projects with units')

  // 4. Create Leads
  const leadsData = [
    { name: 'Vikram Joshi', phone: '9112233001', email: 'vikram@gmail.com', source: 'MAGICBRICKS' as const, budget: 7500000, configPref: '2BHK', language: 'hi-IN', status: 'NEW' as const, projectId: project1.id, agentId: rahul.id },
    { name: 'Anita Desai', phone: '9112233002', email: 'anita.d@yahoo.com', source: 'NINETYNINE' as const, budget: 9000000, configPref: '3BHK', language: 'hi-IN', status: 'CONTACTED' as const, projectId: project1.id, agentId: rahul.id },
    { name: 'Rajesh Mehta', phone: '9112233003', email: 'rajesh.m@outlook.com', source: 'HOUSING' as const, budget: 8500000, configPref: '3BHK', language: 'gu-IN', status: 'WARM' as const, projectId: project1.id, agentId: sneha.id },
    { name: 'Priyanka Shah', phone: '9112233004', source: 'META' as const, budget: 7000000, configPref: '2BHK', language: 'hi-IN', status: 'HOT' as const, projectId: project1.id, agentId: rahul.id },
    { name: 'Sanjay Kulkarni', phone: '9112233005', email: 'sanjay.k@gmail.com', source: 'WALKIN' as const, budget: 13000000, configPref: '4BHK', language: 'mr-IN', status: 'SITE_VISIT' as const, projectId: project2.id, agentId: sneha.id },
    { name: 'Meera Nair', phone: '9112233006', source: 'REFERRAL' as const, budget: 11000000, configPref: '3BHK Premium', language: 'hi-IN', status: 'NEGOTIATION' as const, projectId: project2.id, agentId: amit.id },
    { name: 'Deepak Gupta', phone: '9112233007', email: 'deepak.g@gmail.com', source: 'MAGICBRICKS' as const, budget: 6500000, configPref: '2BHK', language: 'hi-IN', status: 'BOOKED' as const, projectId: project1.id, agentId: rahul.id },
    { name: 'Kavita Iyer', phone: '9112233008', source: 'META' as const, budget: 9500000, configPref: '3BHK', language: 'ta-IN', status: 'LOST' as const, projectId: project1.id, agentId: sneha.id, notes: 'Chose competitor project in Hinjewadi' },
    { name: 'Arjun Reddy', phone: '9112233009', email: 'arjun.r@gmail.com', source: 'NINETYNINE' as const, budget: 14000000, configPref: '4BHK', language: 'te-IN', status: 'NEW' as const, projectId: project2.id, agentId: amit.id },
    { name: 'Sunita Verma', phone: '9112233010', source: 'HOUSING' as const, budget: 7500000, configPref: '2BHK', language: 'hi-IN', status: 'CONTACTED' as const, projectId: project1.id, agentId: rahul.id },
    { name: 'Nikhil Bhatt', phone: '9112233011', email: 'nikhil.b@outlook.com', source: 'WALKIN' as const, budget: 10000000, configPref: '3BHK', language: 'gu-IN', status: 'WARM' as const, projectId: project2.id, agentId: sneha.id },
    { name: 'Pooja Saxena', phone: '9112233012', source: 'REFERRAL' as const, budget: 8000000, configPref: '3BHK', language: 'hi-IN', status: 'NEW' as const, projectId: project1.id, agentId: amit.id },
    { name: 'Rohan Kapoor', phone: '9112233013', email: 'rohan.k@gmail.com', source: 'META' as const, budget: 12000000, configPref: '3BHK Premium', language: 'hi-IN', status: 'HOT' as const, projectId: project2.id, agentId: rahul.id },
    { name: 'Geeta Patel', phone: '9112233014', source: 'MAGICBRICKS' as const, budget: 6800000, configPref: '2BHK', language: 'gu-IN', status: 'CONTACTED' as const, projectId: project1.id, agentId: sneha.id },
    { name: 'Manish Tiwari', phone: '9112233015', email: 'manish.t@yahoo.com', source: 'NINETYNINE' as const, budget: 9200000, configPref: '3BHK', language: 'hi-IN', status: 'WARM' as const, projectId: project1.id, agentId: amit.id },
    { name: 'Rekha Sharma', phone: '9112233016', source: 'HOUSING' as const, budget: 13500000, configPref: '4BHK', language: 'hi-IN', status: 'SITE_VISIT' as const, projectId: project2.id, agentId: rahul.id },
    { name: 'Aakash Singh', phone: '9112233017', email: 'aakash.s@gmail.com', source: 'WALKIN' as const, budget: 7200000, configPref: '2BHK', language: 'hi-IN', status: 'NEW' as const, projectId: project1.id, agentId: sneha.id },
    { name: 'Divya Menon', phone: '9112233018', source: 'META' as const, budget: 11500000, configPref: '3BHK Premium', language: 'hi-IN', status: 'CONTACTED' as const, projectId: project2.id, agentId: amit.id },
    { name: 'Kunal Jain', phone: '9112233019', email: 'kunal.j@outlook.com', source: 'REFERRAL' as const, budget: 8500000, configPref: '3BHK', language: 'hi-IN', status: 'HOT' as const, projectId: project1.id, agentId: rahul.id },
    { name: 'Swati Deshpande', phone: '9112233020', source: 'MAGICBRICKS' as const, budget: 14500000, configPref: '4BHK Penthouse', language: 'mr-IN', status: 'NEGOTIATION' as const, projectId: project2.id, agentId: sneha.id },
  ]

  const leads = await Promise.all(
    leadsData.map((lead) =>
      prisma.lead.create({
        data: { ...lead, builderId: builder.id },
      })
    )
  )
  console.log(`Created ${leads.length} leads`)

  // 5. Create Scripts
  const scriptsData = [
    {
      type: 'OPENER' as const, title: 'Warm Introduction', isGlobal: true,
      content: { en: 'Hello {name}, this is {agent} from Skyline Developers. I noticed you were looking at properties in Pune. Would you like to know about our latest project?', hi: 'Namaste {name} ji, main {agent} bol raha hoon Skyline Developers se. Maine dekha aap Pune mein property dhundh rahe hain. Kya aap humare naye project ke baare mein jaanna chahenge?' },
    },
    {
      type: 'OPENER' as const, title: 'Referral Follow-up', isGlobal: true,
      content: { en: 'Hi {name}, {referrer} suggested I reach out to you. They recently visited our project and thought you might be interested.', hi: 'Hello {name} ji, {referrer} ne aapke baare mein bataya. Unhone recently humare project visit kiya tha aur unhe laga ki aapko bhi interest ho sakta hai.' },
    },
    {
      type: 'OBJECTION' as const, title: 'Price Too High', trigger: 'mehenga,costly,expensive,bahut zyada,price kam karo,budget nahi', isGlobal: true,
      content: { en: 'I understand your concern. Let me show you the EMI breakdown - at current rates, your monthly outgo would be just ₹{emi}. Plus, properties in this area have appreciated 15% in the last year.', hi: 'Main samajh sakta hoon sir. EMI calculate karein toh monthly sirf ₹{emi} aata hai. Aur is area mein last year 15% appreciation hua hai, toh ye actually investment ke liye best time hai.' },
    },
    {
      type: 'OBJECTION' as const, title: 'Location Concern', trigger: 'location,far,door,connectivity,metro nahi', isGlobal: true,
      content: { en: 'Great question! The upcoming metro line will have a station just 500 meters from our project. Plus, we have direct road access to Hinjewadi IT Park - just 10 minutes.', hi: 'Bahut accha sawal! Jo naya metro aa raha hai, uska station sirf 500 meter door hoga. Aur Hinjewadi IT Park sirf 10 minute mein reach kar sakte hain direct road se.' },
    },
    {
      type: 'OBJECTION' as const, title: 'Family Decision', trigger: 'sochna hai,wife se baat,family decision,discuss karna hai,time chahiye', isGlobal: true,
      content: { en: 'Of course, this is a family decision. Why don\'t you bring your family for a site visit this weekend? We have a special family tour planned.', hi: 'Bilkul, ye family decision hai. Kyun na aap is weekend family ke saath site visit ke liye aa jaayein? Hum special family tour plan karte hain aur sab kuch detail mein dikhate hain.' },
    },
    {
      type: 'OBJECTION' as const, title: 'RERA Concern', trigger: 'rera,legal,registered,papers,documents', isGlobal: true,
      content: { en: 'We are fully RERA registered - number {rera}. You can verify on MahaRERA website. All our documents including title report, commencement certificate are ready for review.', hi: 'Humare project ka RERA number hai {rera}, aap MahaRERA website pe verify kar sakte hain. Title report, CC, sab documents ready hain, aap chahein toh hum share kar dete hain.' },
    },
    {
      type: 'OBJECTION' as const, title: 'Competitor Comparison', trigger: 'godrej,prestige,lodha,other project,doosra project,compare', isGlobal: true,
      content: { en: 'I appreciate you doing your research! Compared to {competitor}, we offer 10% more carpet area at a similar price point, plus our amenities package includes {amenity} which they don\'t have.', hi: 'Research karna zaroori hai! {competitor} se compare karein toh humara carpet area 10% zyada hai similar price pe, aur humare amenities mein {amenity} bhi hai jo unke paas nahi hai.' },
    },
    {
      type: 'CLOSE' as const, title: 'Site Visit Push', isGlobal: true,
      content: { en: 'Shall we block a 2BHK for you? We have a special pre-launch rate that expires this Friday. I can arrange a site visit tomorrow if that works.', hi: 'Kya hum aapke liye ek 2BHK block kar dein? Humare paas ek special pre-launch rate hai jo is Friday expire ho raha hai. Kal site visit arrange kar doon?' },
    },
    {
      type: 'CLOSE' as const, title: 'Urgency Close', isGlobal: true,
      content: { en: 'Just to let you know, we only have 3 units left on this floor. The last 5 units sold in just 2 weeks. Would you like me to hold one for you?', hi: 'Aapko bata doon ki is floor pe sirf 3 units bache hain. Last 5 units sirf 2 hafte mein bik gaye the. Kya aapke liye ek hold karwa doon?' },
    },
    {
      type: 'FOLLOWUP' as const, title: 'Post-Visit Follow-up', isGlobal: true,
      content: { en: 'Hi {name}, it was great meeting you at our project yesterday. As discussed, I\'m sending you the floor plan and payment schedule. Any questions?', hi: 'Hi {name} ji, kal site visit mein aapse milke accha laga. Jaise discuss kiya tha, floor plan aur payment schedule bhej raha hoon. Koi sawal ho toh batayein.' },
    },
  ]

  const scripts = await Promise.all(
    scriptsData.map((script) =>
      prisma.script.create({
        data: {
          ...script,
          projectId: script.isGlobal ? null : project1.id,
        },
      })
    )
  )
  console.log(`Created ${scripts.length} scripts`)

  // 6. Create Call Sessions with transcripts
  const callSessionsData = [
    {
      leadId: leads[1].id, agentId: rahul.id, durationSeconds: 245,
      transcript: 'Agent: Hello Anita ji, main Rahul bol raha hoon Skyline Developers se.\nAnita: Haan boliye.\nAgent: Aapne MagicBricks pe 3BHK dekha tha Wakad mein. Kya aapko interest hai?\nAnita: Haan, mera budget 90 lakh ke aas paas hai.\nAgent: Perfect, humare 3BHK start hote hain 85 lakh se. Carpet area 1200 sqft hai.\nAnita: Possession kab tak hoga?\nAgent: December 2026 tak possession milega. RERA registered hai.\nAnita: Thik hai, husband se baat karke batati hoon.\nAgent: Bilkul, aap dono weekend pe site visit ke liye aa jayiye.',
      aiSummary: 'Lead interested in 3BHK within 90L budget. Asked about possession timeline. Needs to discuss with husband. Weekend site visit suggested.',
      objectionsHit: ['family_decision', 'possession'],
      outcome: 'CALLBACK_REQUESTED' as const,
      nextAction: 'Call back Thursday, she will discuss with husband',
    },
    {
      leadId: leads[3].id, agentId: rahul.id, durationSeconds: 180,
      transcript: 'Agent: Priyanka ji namaste, Rahul from Skyline.\nPriyanka: Hi Rahul, I was waiting for your call.\nAgent: Great! Aapne 2BHK ke liye enquiry kiya tha. 70 lakh budget mein best options hain.\nPriyanka: Haan, but location thoda far lag raha hai office se.\nAgent: Actually Wakad se Hinjewadi sirf 10 min hai. Aur metro bhi aa raha hai.\nPriyanka: Accha? That sounds good. Site visit kar sakti hoon?\nAgent: Bilkul! Kal 11 AM chalega?\nPriyanka: Done!',
      aiSummary: 'Enthusiastic lead. Had location concern but resolved with metro connectivity info. Site visit scheduled for tomorrow 11 AM.',
      objectionsHit: ['location'],
      outcome: 'SITE_VISIT_FIXED' as const,
      nextAction: 'Site visit tomorrow 11 AM',
    },
    {
      leadId: leads[4].id, agentId: sneha.id, durationSeconds: 420,
      transcript: 'Agent: Sanjay sir, Sneha Kulkarni from Skyline Serenity, Baner.\nSanjay: Haan Sneha, boliye.\nAgent: Sir aapne 4BHK ke liye interest dikhaya tha. 1.3 Cr budget mein best option hai.\nSanjay: Hmm, Godrej bhi dekh raha hoon. Unka bhi Baner mein project hai.\nAgent: Sir Godrej accha hai, but compare karein toh humara carpet area 200 sqft zyada hai same price pe. Plus humare paas private theatre hai.\nSanjay: Accha? Price thoda negotiate ho sakta hai?\nAgent: Sir, abhi pre-launch offer hai. 5 lakh ka benefit mil sakta hai. But ye offer sirf is week tak hai.\nSanjay: Thik hai, kal site visit karta hoon family ke saath.',
      aiSummary: 'Premium buyer comparing with Godrej. Addressed competition objection with carpet area advantage. Price negotiation likely. Family site visit planned.',
      objectionsHit: ['competition', 'price'],
      outcome: 'SITE_VISIT_FIXED' as const,
      nextAction: 'Site visit tomorrow with family',
    },
    {
      leadId: leads[5].id, agentId: amit.id, durationSeconds: 300,
      transcript: 'Agent: Meera ma\'am, Amit Deshmukh from Skyline.\nMeera: Hi Amit, I visited last week. Really liked the project.\nAgent: Thank you! So 3BHK Premium pe interest hai na?\nMeera: Haan, but price 1.1 Cr thoda high hai. Can you do something?\nAgent: Ma\'am abhi festival offer chal raha hai - modular kitchen free aur registry charges hum pay karenge. Total saving around 4-5 lakh.\nMeera: Hmm accha hai. Kya EMI calculate kar sakte ho?\nAgent: Bilkul! SBI se 8.5% pe monthly sirf 82,000 aayega. 20 year loan pe.\nMeera: Let me think about it. But I\'m very interested.\nAgent: Perfect ma\'am. Booking amount sirf 2 lakh hai to block the unit.',
      aiSummary: 'Highly interested in 3BHK Premium. Price negotiation in progress - offered festival scheme. EMI discussed at 82K/month. Very likely to convert.',
      objectionsHit: ['price'],
      outcome: 'CONNECTED' as const,
      nextAction: 'Follow up in 2 days with payment plan options',
    },
    {
      leadId: leads[7].id, agentId: sneha.id, durationSeconds: 90,
      transcript: 'Agent: Kavita ma\'am, Sneha from Skyline Heights.\nKavita: Hi, actually I already booked a flat in Hinjewadi.\nAgent: Oh congratulations! Kaunsa project?\nKavita: ABC Residences. They gave a better deal.\nAgent: Accha, no problem ma\'am. If anything changes, please feel free to reach out.\nKavita: Sure, thank you.',
      aiSummary: 'Lead lost to competitor (ABC Residences in Hinjewadi). Booked with competitor already.',
      objectionsHit: ['competition'],
      outcome: 'REJECTED' as const,
      nextAction: 'Mark as lost. No follow-up needed.',
    },
  ]

  await Promise.all(
    callSessionsData.map((session) =>
      prisma.callSession.create({ data: session })
    )
  )
  console.log('Created 5 call sessions')

  // 7. Create Follow-ups
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const dayAfter = new Date()
  dayAfter.setDate(dayAfter.getDate() + 2)

  await prisma.followUp.createMany({
    data: [
      { leadId: leads[1].id, dueAt: tomorrow, type: 'CALL', message: 'Follow up on site visit discussion with husband' },
      { leadId: leads[3].id, dueAt: tomorrow, type: 'SITE_VISIT', message: 'Site visit scheduled at 11 AM' },
      { leadId: leads[5].id, dueAt: dayAfter, type: 'WHATSAPP', message: 'Send payment plan options', language: 'hi-IN' },
      { leadId: leads[12].id, dueAt: tomorrow, type: 'CALL', message: 'Hot lead - discuss pricing and visit' },
      { leadId: leads[18].id, dueAt: dayAfter, type: 'CALL', message: 'Follow up on 3BHK interest' },
    ],
  })
  console.log('Created 5 follow-ups')

  console.log('\nSeeding complete!')
  console.log('Login credentials:')
  console.log('  Admin: admin@skyline.com / admin123')
  console.log('  Agent: rahul@skyline.com / agent123')
  console.log('  Agent: sneha@skyline.com / agent123')
  console.log('  Agent: amit@skyline.com / agent123')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
