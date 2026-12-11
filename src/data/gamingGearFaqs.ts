export interface GamingGearFaqItem {
  question: string;
  answer: string;
}

export const GAMING_GEAR_FAQS: readonly GamingGearFaqItem[] = [
  {
    question: 'What is Gaming Gear?',
    answer:
      'Explore gaming accessories and equipment selected for gamers, including controllers, keyboards, mice, headsets and more.',
  },
  {
    question: 'What types of gaming products can I find?',
    answer:
      'You can discover gaming accessories, PC gaming gear, console accessories, controllers, headsets, keyboards, mice and other gaming-related products.',
  },
  {
    question: 'How can I view a product?',
    answer:
      'Select any product to view its available details, images and product information.',
  },
  {
    question: 'How can I buy a product?',
    answer:
      "Open the product link to visit the seller's website, where you can check purchasing options and complete your order.",
  },
  {
    question: 'Are product prices always accurate?',
    answer:
      "Prices and availability may change. Always check the latest information on the seller's website before purchasing.",
  },
  {
    question: 'Can I find products for PC and console gaming?',
    answer:
      'Yes, Gaming Gear may include accessories for PC, PlayStation, Xbox and other gaming platforms, depending on product availability.',
  },
  {
    question: 'What should I check before buying?',
    answer:
      'Check product specifications, compatibility, seller information, shipping details and return policies before placing an order.',
  },
  {
    question: 'What if a product is unavailable?',
    answer:
      "If a product is unavailable, check the seller's website for updated stock information or alternative options.",
  },
] as const;
