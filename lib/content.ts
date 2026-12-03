import { presets } from "./geometry";
const notes: [string, string][] = [
  [
    "Tiny square",
    "At 100 × 100, small facial details and thin text can disappear. Center the subject and crop tightly for a thumbnail, or pad an existing square mark to protect its edges.",
  ],
  [
    "Compact avatar",
    "This compact square gives an avatar a little room around the face. Keep important details away from the corners when it might be shown inside a circular mask.",
  ],
  [
    "Square thumbnail",
    "Use this square for compact cards and thumbnails. Leave breathing room around a product by padding the image with the same color as the card.",
  ],
  [
    "Profile square",
    "Use this intermediate square for profile pictures or consistently sized contact sheets. Start with a larger original if you want a crisp result.",
  ],
  [
    "Square graphic",
    "A 512-pixel square works for illustrations and graphic previews. Use PNG or WebP when the graphic has a transparent background.",
  ],
  [
    "Product square",
    "Use 600 × 600 to give photos in a square grid a consistent footprint. Crop products with roomy borders or pad tightly framed products to preserve them.",
  ],
  [
    "Detailed square",
    "An 800-pixel square leaves space for product texture or illustration detail. Use crop for a full square or pad when every part of the artwork has to stay visible.",
  ],
  [
    "Wide banner",
    "This 256:125 banner is slightly wider than 2:1. Place the focal point near the center or move the crop vertically to keep the important part of a tall original.",
  ],
  [
    "Large square",
    "A 1,024-pixel square gives artwork room for fine details. Keep straight edges and lettering out of a crop by using Pad for tall or wide illustrations.",
  ],
  [
    "Square photo",
    "Use this square to frame balanced compositions. For a series of photos, adjust the crop on each one so faces and other subjects stay at a consistent height.",
  ],
  [
    "Portrait photo",
    "This 4:5 portrait gives a little more vertical room than a square. Crop around a tall subject or add padding to preserve text near the top and bottom.",
  ],
  [
    "Tall portrait",
    "A 9:16 portrait suits a tall phone display. Landscape photos lose a substantial amount at the sides when cropped. Pad if the whole scene matters.",
  ],
  [
    "HD landscape",
    "This 16:9 landscape is useful for slides and wide previews. Use JPEG or WebP for photos when you also need a smaller file.",
  ],
  [
    "Full HD landscape",
    "This 16:9 image is 1,920 pixels wide. Use a high-resolution original for display backgrounds or large slides. Enlarging a small original cannot recover fine detail.",
  ],
];
function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}
export const sizePages = presets.map((size, index) => {
  const ratio = gcd(size.width, size.height);
  return {
    ...size,
    slug: "resize-image-to-" + size.width + "x" + size.height,
    label: notes[index][0],
    note: notes[index][1],
    ratio: size.width / ratio + ":" + size.height / ratio,
  };
});
export const faq = [
  [
    "How do I resize an image to exact pixels?",
    "Select an image, enter the width and height in pixels, then choose Pad, Crop or Stretch. Select an output format and choose Resize Image. Check the actual dimensions in the result before downloading.",
  ],
  [
    "What is the difference between Fit, Crop, Pad and Stretch?",
    "Fit keeps the original proportions inside the requested bounds. Crop fills the requested size and trims the edges. Pad fills unused space with a color or transparency. Stretch fills the exact size and may distort the image.",
  ],
  [
    "How do I keep the original aspect ratio?",
    "Turn on Lock ratio to keep width and height proportional when you change either dimension. For a fixed canvas with a different ratio, choose Pad to keep the whole image, or Crop to fill the canvas without distortion.",
  ],
  [
    "Which image formats can I use?",
    "SizeSolved accepts still JPG, PNG and WebP images and exports those same formats when your browser supports encoding them. Use PNG or WebP if you need transparency. JPG fills transparent areas with a background color.",
  ],
  [
    "Can I resize an image to a specific file size?",
    "Set a maximum in KB or MB under Advanced settings. JPG and WebP can lower quality to try to meet it. PNG is lossless. If the target is unreachable, SizeSolved shows the smallest generated result and keeps your chosen dimensions.",
  ],
  [
    "Will resizing affect image quality?",
    "Downsizing removes pixels and usually makes a file smaller. Upscaling adds pixels but cannot recover original detail. Lower JPG or WebP quality may introduce visible compression artifacts.",
  ],
  [
    "Does SizeSolved upload my images?",
    "Image data is processed in your browser and stays on your device. Temporary previews are cleared when you start over or leave the page.",
  ],
  [
    "Can I resize images on my phone?",
    "Yes. Choose an image from your device, enter the dimensions and download the result. Supported formats and the largest workable image depend on available browser memory.",
  ],
];
export const infoPages = {
  about: {
    title: "About SizeSolved",
    intro: "SizeSolved is a free image resizer for everyday work.",
    sections: [
      [
        "Exact dimensions, in your browser",
        "Resize JPG, PNG and WebP images to the dimensions you choose. You can crop, pad, fit or stretch your image, then check its actual dimensions and file size before downloading.",
      ],
      [
        "Private by design",
        "Image processing happens on your device. SizeSolved does not require an account, and your image is not sent to a processing server.",
      ],
    ],
  },
  contact: {
    title: "Contact",
    intro: "Get in touch about SizeSolved.",
    sections: [
      [
        "Reporting a problem",
        "Include your browser, device, approximate image size and the steps that led to the problem. Please leave out private images, file names and image metadata.",
      ],
    ],
  },
  privacy: {
    title: "Privacy Policy",
    intro:
      "This policy explains how SizeSolved handles images and optional website services.",
    sections: [
      [
        "Your image stays on your device",
        "Your selected image and resized output are processed in temporary browser memory. SizeSolved does not upload your image or store image bytes in cookies, browser storage or a database. Temporary previews are released when you start over or leave.",
      ],
      [
        "Website access and optional services",
        "The hosting provider may process standard connection information to serve and protect the site. If enabled and allowed by your privacy choices, Google Analytics can measure aggregate visits and anonymous tool actions. Image contents, filenames, local paths and image metadata are excluded from those events.",
      ],
      [
        "Advertising and choices",
        "If enabled and permitted by the applicable consent platform, Google AdSense may use cookies or similar technologies and process information such as IP address and device information. Review your analytics setting below and use the advertising provider’s privacy controls when available.",
      ],
    ],
  },
  terms: {
    title: "Terms of Use",
    intro: "These terms apply when you use the SizeSolved website and resizer.",
    sections: [
      [
        "Using the resizer",
        "The core tool is free. Only resize images you have the right to use and follow the rules that apply to your use. Keep a copy of your original and verify the downloaded file meets your needs.",
      ],
      [
        "Browser and image limits",
        "Available formats, file sizes and performance depend on your device and browser. Some file size targets cannot be met at the selected dimensions and format. The tool is provided as available, without promises of uninterrupted service or suitability for any specific use.",
      ],
    ],
  },
  "cookie-policy": {
    title: "Cookie Policy",
    intro: "The image resizer works without advertising or analytics cookies.",
    sections: [
      [
        "Privacy preferences",
        "If optional analytics is configured, your browser can store your choice locally. Your images and outputs are not written to browser storage.",
      ],
      [
        "Optional analytics and ads",
        "When enabled and allowed, Google Analytics and AdSense may use cookies or similar storage. Analytics can be allowed or disabled below. For ads, use the consent controls supplied by the configured provider when available.",
      ],
    ],
  },
};
