export function Campus() {
  return (
    <div className="campus" aria-hidden="true">
      <svg
        viewBox="0 0 520 248"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d="M12 230h496M30 238h460M65 246h390M48 230V118h105M472 230V118H367M40 118l25-29h108M480 118l-25-29H347M48 129h100m224 0h100" />
        {[62, 95, 128, 372, 405, 438].map((x) => (
          <g key={x} transform={"translate(" + x + " 0)"}>
            <path d="M0 224v-24a10 10 0 0120 0v24zm0-49v-24a10 10 0 0120 0v24zM10 175v-34m0 83v-34" />
          </g>
        ))}
        <path d="M145 230h230l-8-8H153zM159 222v-7h202v7M166 215v-7h188v7M152 122h216L260 65zM169 116h182l-91-43zM158 122v10h204v-10M208 89V62h104v27M221 62V47a39 39 0 0178 0v15M245 62V47q15-78 30 0v15M260 8V1" />
        <circle cx="260" cy="99" r="9" />
        <path d="M260 93v6l5 2" />
        {[171, 204, 237, 270, 303, 336].map((x) => (
          <path
            key={x}
            transform={"translate(" + x + " 132)"}
            d="M-4 0h22v6H-4zM0 6h14v64H0zm-4 64h22v6H-4zM7 10v56"
          />
        ))}
        <path
          d="M173 45a77 77 0 00-58 28M347 45a77 77 0 0158 28"
          opacity=".45"
        />
      </svg>
      <p>
        Plan events, review campaign assets and approve a simulated launch for
        Connected University.
      </p>
    </div>
  );
}
