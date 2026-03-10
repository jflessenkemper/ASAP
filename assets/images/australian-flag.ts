// Australian flag as an inline SVG data URI for cross-platform use
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 600">
  <rect fill="#012169" width="1200" height="600"/>
  <g>
    <clipPath id="c"><rect width="600" height="300"/></clipPath>
    <g clip-path="url(#c)">
      <path d="M0,0 L600,300 M600,0 L0,300" stroke="#FFF" stroke-width="72"/>
      <path d="M0,0 L600,300" stroke="#C8102E" stroke-width="36"/>
      <path d="M600,0 L0,300" stroke="#C8102E" stroke-width="36"/>
      <path d="M300,0 V300 M0,150 H600" stroke="#FFF" stroke-width="100"/>
      <path d="M300,0 V300 M0,150 H600" stroke="#C8102E" stroke-width="60"/>
    </g>
  </g>
  <polygon fill="#FFF" points="253.0,417.0 262.8,446.7 292.1,435.8 274.9,462.0 301.7,478.1 270.6,481.0 274.7,512.0 253.0,489.5 231.3,512.0 235.4,481.0 204.3,478.1 231.1,462.0 213.9,435.8 243.2,446.7"/>
  <polygon fill="#FFF" points="890.0,509.0 893.5,519.7 904.1,515.8 897.9,525.2 907.5,531.0 896.3,532.1 897.8,543.2 890.0,535.1 882.2,543.2 883.7,532.1 872.5,531.0 882.1,525.2 875.9,515.8 886.5,519.7"/>
  <polygon fill="#FFF" points="770.0,195.0 773.5,205.7 784.1,201.8 777.9,211.2 787.5,217.0 776.3,218.1 777.8,229.2 770.0,221.1 762.2,229.2 763.7,218.1 752.5,217.0 762.1,211.2 755.9,201.8 766.5,205.7"/>
  <polygon fill="#FFF" points="890.0,82.0 893.5,92.7 904.1,88.8 897.9,98.2 907.5,104.0 896.3,105.1 897.8,116.2 890.0,108.1 882.2,116.2 883.7,105.1 872.5,104.0 882.1,98.2 875.9,88.8 886.5,92.7"/>
  <polygon fill="#FFF" points="1010.0,289.0 1013.5,299.7 1024.1,295.8 1017.9,305.2 1027.5,311.0 1016.3,312.1 1017.8,323.2 1010.0,315.1 1002.2,323.2 1003.7,312.1 992.5,311.0 1002.1,305.2 995.9,295.8 1006.5,299.7"/>
  <polygon fill="#FFF" points="950.0,381.0 953.2,388.6 961.4,389.3 955.1,394.7 957.1,402.7 950.0,398.4 942.9,402.7 944.9,394.7 938.6,389.3 946.8,388.6"/>
</svg>`;

export const AUSTRALIAN_FLAG_URI = `data:image/svg+xml;base64,${typeof btoa !== 'undefined' ? btoa(SVG) : Buffer.from(SVG).toString('base64')}`;

export const AUSTRALIAN_FLAG_SVG = SVG;
