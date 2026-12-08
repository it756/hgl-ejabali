export const Radio = ({
  checked,
  "data-testid": dataTestId,
}: {
  checked: boolean
  "data-testid"?: string
}) => {
  return (
    <>
      <button
        type="button"
        role="radio"
        aria-checked="true"
        data-state={checked ? "checked" : "unchecked"}
        className="group relative flex h-5 w-5 items-center justify-center"
        data-testid={dataTestId || "radio-button"}
      >
        <div className="flex h-[18px] w-[18px] items-center justify-center rounded-full border border-secondary bg-primary transition-colors group-hover:border-action group-disabled:border-disabled group-disabled:bg-disabled group-data-[state=checked]:border-action group-data-[state=checked]:bg-action">
          {checked && (
            <span
              data-state={checked ? "checked" : "unchecked"}
              className="group flex items-center justify-center"
            >
              <div className="h-1.5 w-1.5 rounded-full bg-primary group-disabled:bg-disabled"></div>
            </span>
          )}
        </div>
      </button>
    </>
  )
}
