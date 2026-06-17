using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace backend.Migrations
{
    /// <inheritdoc />
    public partial class AddModerationFieldsToLogs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "AdminValidated",
                table: "CoachInteractionLogs",
                type: "boolean",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FlagReason",
                table: "CoachInteractionLogs",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsFlagged",
                table: "CoachInteractionLogs",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AdminValidated",
                table: "CoachInteractionLogs");

            migrationBuilder.DropColumn(
                name: "FlagReason",
                table: "CoachInteractionLogs");

            migrationBuilder.DropColumn(
                name: "IsFlagged",
                table: "CoachInteractionLogs");
        }
    }
}
