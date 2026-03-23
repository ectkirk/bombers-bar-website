import type { Metadata } from 'next';
import type { PageMetadataOptions } from '@/types/api';

export function generatePageMetadata(options: PageMetadataOptions): Metadata {
  const { title, description, image = '/logo.png', imageWidth = 512, imageHeight = 512 } = options;

  const fullTitle = `${title} - Bombers Bar`;

  return {
    title: fullTitle,
    description,
    openGraph: {
      title: fullTitle,
      description,
      images: [
        {
          url: image,
          width: imageWidth,
          height: imageHeight,
          alt: 'Bombers Bar Logo',
        },
      ],
    },
    twitter: {
      card: 'summary',
      title: fullTitle,
      description,
      images: [image],
    },
  };
}
